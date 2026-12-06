// =====================================================================
//  MON PLAN REPAS — code natif iOS (plugin Capacitor « MonPlan »)
//  ---------------------------------------------------------------------
//  Ce que l'app web ne peut pas faire seule :
//   • Apple Santé (HealthKit) : écrire les pesées, lire le poids,
//     enregistrer les séances de musculation ;
//   • widget d'écran d'accueil : lui transmettre calories et séance du jour.
//
//  Côté JavaScript : js/natif.js appelle ces fonctions (MonPlan.xxx).
//  Ce fichier est copié dans ios/App/App par « npm run ios:preparer »
//  (le texte __APP_GROUP__ y est remplacé par le vrai nom du groupe d'apps).
// =====================================================================

import Foundation
import Capacitor
import HealthKit
import WidgetKit

@objc(MonPlanPlugin)
public class MonPlanPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "MonPlanPlugin"
    public let jsName = "MonPlan"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "santeDisponible", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "santeAutoriser", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "santeEcrirePoids", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "santeLirePoids", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "santeEnregistrerSeance", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "majWidget", returnType: CAPPluginReturnPromise)
    ]

    /// Groupe d'apps partagé avec le widget (même nom dans le widget)
    static let groupe = "__APP_GROUP__"

    private let sante = HKHealthStore()
    private let kg = HKUnit.gramUnit(with: .kilo)

    /// Date JavaScript (millisecondes) → Date Swift
    private func date(_ ms: Double?) -> Date {
        guard let ms = ms else { return Date() }
        return Date(timeIntervalSince1970: ms / 1000)
    }

    // MARK: - Apple Santé

    /// Santé existe-t-il sur cet appareil ? (non sur iPad ancien, par exemple)
    @objc func santeDisponible(_ call: CAPPluginCall) {
        call.resolve(["disponible": HKHealthStore.isHealthDataAvailable()])
    }

    /// Affiche la fenêtre d'Apple où la personne choisit ce qu'elle partage
    @objc func santeAutoriser(_ call: CAPPluginCall) {
        guard HKHealthStore.isHealthDataAvailable(),
              let poids = HKObjectType.quantityType(forIdentifier: .bodyMass) else {
            call.reject("Apple Santé n'est pas disponible sur cet appareil.")
            return
        }
        let ecriture: Set<HKSampleType> = [poids, HKObjectType.workoutType()]
        let lecture: Set<HKObjectType> = [poids]
        sante.requestAuthorization(toShare: ecriture, read: lecture) { ok, erreur in
            if let erreur = erreur { call.reject(erreur.localizedDescription); return }
            call.resolve(["ok": ok])
        }
    }

    /// Enregistre une pesée : { kg: 75.2, date: <ms>, id: "p_2026-12-05" }
    @objc func santeEcrirePoids(_ call: CAPPluginCall) {
        guard let valeur = call.getDouble("kg"), valeur > 0,
              let type = HKQuantityType.quantityType(forIdentifier: .bodyMass) else {
            call.reject("Poids manquant.")
            return
        }
        let quand = date(call.getDouble("date"))
        let echantillon = HKQuantitySample(type: type,
                                           quantity: HKQuantity(unit: kg, doubleValue: valeur),
                                           start: quand, end: quand,
                                           metadata: ["MonPlanRepasId": call.getString("id") ?? ""])
        sante.save(echantillon) { ok, erreur in
            if let erreur = erreur { call.reject(erreur.localizedDescription); return }
            call.resolve(["ok": ok])
        }
    }

    /// Pesées enregistrées par d'AUTRES apps (balance connectée…) depuis une date : { depuis: <ms> }
    @objc func santeLirePoids(_ call: CAPPluginCall) {
        guard let type = HKQuantityType.quantityType(forIdentifier: .bodyMass) else {
            call.reject("Apple Santé n'est pas disponible sur cet appareil.")
            return
        }
        let predicat = HKQuery.predicateForSamples(withStart: date(call.getDouble("depuis") ?? 0), end: Date(), options: [])
        let tri = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
        let notreApp = Bundle.main.bundleIdentifier ?? ""
        let unite = kg
        let requete = HKSampleQuery(sampleType: type, predicate: predicat, limit: HKObjectQueryNoLimit, sortDescriptors: [tri]) { _, resultats, erreur in
            if let erreur = erreur { call.reject(erreur.localizedDescription); return }
            let pesees: [[String: Any]] = (resultats as? [HKQuantitySample] ?? [])
                .filter { $0.sourceRevision.source.bundleIdentifier != notreApp }   // nos propres pesées : déjà dans l'app
                .map { ["kg": $0.quantity.doubleValue(for: unite), "date": $0.startDate.timeIntervalSince1970 * 1000] }
            call.resolve(["pesees": pesees])
        }
        sante.execute(requete)
    }

    /// Enregistre une séance de musculation : { debut: <ms>, fin: <ms>, nom: "Full body A" }
    @objc func santeEnregistrerSeance(_ call: CAPPluginCall) {
        guard let debutMs = call.getDouble("debut"), let finMs = call.getDouble("fin"), finMs > debutMs else {
            call.reject("Heures de séance manquantes.")
            return
        }
        let debut = date(debutMs), fin = date(finMs)
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .traditionalStrengthTraining
        configuration.locationType = .indoor
        let builder = HKWorkoutBuilder(healthStore: sante, configuration: configuration, device: .local())
        builder.beginCollection(withStart: debut) { ok, erreur in
            guard ok else { call.reject(erreur?.localizedDescription ?? "Séance non enregistrée."); return }
            builder.addMetadata([HKMetadataKeyWorkoutBrandName: call.getString("nom") ?? "Musculation"]) { _, _ in
                builder.endCollection(withEnd: fin) { _, _ in
                    builder.finishWorkout { seance, erreur in
                        if let erreur = erreur { call.reject(erreur.localizedDescription); return }
                        call.resolve(["ok": seance != nil])
                    }
                }
            }
        }
    }

    // MARK: - Widget

    /// Données affichées par le widget (voir natif-ios/Widget/MonPlanWidget.swift)
    @objc func majWidget(_ call: CAPPluginCall) {
        guard let partage = UserDefaults(suiteName: MonPlanPlugin.groupe) else {
            call.reject("Groupe d'apps non configuré.")
            return
        }
        partage.set(call.getString("jour") ?? "", forKey: "jour")
        partage.set(call.getDouble("kcalMangees") ?? 0, forKey: "kcalMangees")
        partage.set(call.getDouble("kcalObjectif") ?? 0, forKey: "kcalObjectif")
        partage.set(call.getString("seance") ?? "", forKey: "seance")
        partage.set(call.getString("seanceDetail") ?? "", forKey: "seanceDetail")
        partage.set(call.getString("couleur") ?? "#E63946", forKey: "couleur")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }
}
