// =====================================================================
//  MON PLAN REPAS — widget d'écran d'accueil
//  ---------------------------------------------------------------------
//  Petit format  : jauge des calories restantes.
//  Format moyen  : jauge + séance du jour.
//  Les données viennent de l'app (js/natif.js → MonPlanPlugin.majWidget),
//  rangées dans le « groupe d'apps » partagé. À minuit, le widget repart
//  de zéro tout seul (nouvelle journée) en attendant la prochaine ouverture.
//
//  Copié dans ios/App/MonPlanWidget par « npm run ios:widget ».
// =====================================================================

import WidgetKit
import SwiftUI

private let GROUPE = "__APP_GROUP__"

/// Ce que l'app a transmis
struct DonneesJour {
    var kcalMangees: Double
    var kcalObjectif: Double
    var seance: String
    var seanceDetail: String
    var couleur: Color

    var reste: Double { kcalObjectif - kcalMangees }
    var progression: Double { kcalObjectif > 0 ? min(1, max(0, kcalMangees / kcalObjectif)) : 0 }

    static let exemple = DonneesJour(kcalMangees: 1450, kcalObjectif: 2200, seance: "Full body A", seanceDetail: "6 exercices", couleur: Color(hex: "#E63946"))

    /// Lit les données partagées ; un autre jour que celui enregistré = journée neuve
    static func lire(pour date: Date) -> DonneesJour {
        let partage = UserDefaults(suiteName: GROUPE)
        let format = DateFormatter()
        format.dateFormat = "yyyy-MM-dd"
        let memeJour = partage?.string(forKey: "jour") == format.string(from: date)
        let objectif = partage?.double(forKey: "kcalObjectif") ?? 0
        return DonneesJour(
            kcalMangees: memeJour ? (partage?.double(forKey: "kcalMangees") ?? 0) : 0,
            kcalObjectif: objectif,
            seance: memeJour ? (partage?.string(forKey: "seance") ?? "") : "",
            seanceDetail: memeJour ? (partage?.string(forKey: "seanceDetail") ?? "") : "Ouvre l'app pour ta séance",
            couleur: Color(hex: partage?.string(forKey: "couleur") ?? "#E63946")
        )
    }
}

struct EntreeJour: TimelineEntry {
    let date: Date
    let donnees: DonneesJour
}

struct Fournisseur: TimelineProvider {
    func placeholder(in context: Context) -> EntreeJour { EntreeJour(date: Date(), donnees: .exemple) }

    func getSnapshot(in context: Context, completion: @escaping (EntreeJour) -> Void) {
        completion(context.isPreview ? placeholder(in: context) : EntreeJour(date: Date(), donnees: .lire(pour: Date())))
    }

    /// Maintenant, puis minuit (nouvelle journée). L'app redemande une mise à jour à chaque changement.
    func getTimeline(in context: Context, completion: @escaping (Timeline<EntreeJour>) -> Void) {
        let maintenant = Date()
        let minuit = Calendar.current.startOfDay(for: maintenant.addingTimeInterval(86_400))
        let entrees = [maintenant, minuit].map { EntreeJour(date: $0, donnees: .lire(pour: $0)) }
        completion(Timeline(entries: entrees, policy: .never))
    }
}

/// Jauge circulaire des calories
struct Jauge: View {
    let donnees: DonneesJour
    var body: some View {
        ZStack {
            Circle().stroke(Color.white.opacity(0.15), lineWidth: 9)
            Circle()
                .trim(from: 0, to: donnees.progression)
                .stroke(donnees.couleur, style: StrokeStyle(lineWidth: 9, lineCap: .round))
                .rotationEffect(.degrees(-90))
            VStack(spacing: 0) {
                Text(donnees.kcalObjectif > 0 ? "\(Int(abs(donnees.reste).rounded()))" : "–")
                    .font(.system(size: 24, weight: .heavy, design: .rounded))
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                Text(donnees.reste >= 0 ? "kcal restantes" : "kcal en trop")
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(.white.opacity(0.7))
            }
            .padding(.horizontal, 10)
        }
    }
}

struct VueWidget: View {
    @Environment(\.widgetFamily) var famille
    let entree: EntreeJour

    var body: some View {
        let d = entree.donnees
        Group {
            if famille == .systemSmall {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Aujourd'hui").font(.system(size: 12, weight: .bold)).foregroundStyle(d.couleur)
                    Jauge(donnees: d)
                }
            } else {
                HStack(spacing: 16) {
                    Jauge(donnees: d).frame(width: 112)
                    VStack(alignment: .leading, spacing: 4) {
                        Text("SÉANCE DU JOUR").font(.system(size: 11, weight: .heavy)).foregroundStyle(d.couleur)
                        Text(d.seance.isEmpty ? "Repos" : d.seance)
                            .font(.system(size: 20, weight: .heavy))
                            .lineLimit(2)
                            .minimumScaleFactor(0.7)
                        if !d.seanceDetail.isEmpty {
                            Text(d.seanceDetail).font(.system(size: 12, weight: .medium)).foregroundStyle(.white.opacity(0.7)).lineLimit(2)
                        }
                        Spacer(minLength: 0)
                        Text("\(Int(d.kcalMangees.rounded())) / \(Int(d.kcalObjectif.rounded())) kcal")
                            .font(.system(size: 12, weight: .semibold))
                            .foregroundStyle(.white.opacity(0.8))
                    }
                    Spacer(minLength: 0)
                }
            }
        }
        .foregroundStyle(.white)
        .fondWidget(Color(hex: "#1C1C22"))
    }
}

struct MonPlanWidget: Widget {
    let kind = "MonPlanWidget"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Fournisseur()) { entree in
            VueWidget(entree: entree)
        }
        .configurationDisplayName("Mon Plan Repas")
        .description("Calories restantes et séance du jour.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

// MARK: - Outils

extension View {
    /// Fond du widget (iOS 17 et plus demande « containerBackground »)
    @ViewBuilder func fondWidget(_ couleur: Color) -> some View {
        if #available(iOS 17.0, *) {
            self.containerBackground(couleur, for: .widget)
        } else {
            self.padding().background(couleur)
        }
    }
}

extension Color {
    /// Couleur à partir d'un code « #RRGGBB »
    init(hex: String) {
        let propre = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
        var valeur: UInt64 = 0
        Scanner(string: propre).scanHexInt64(&valeur)
        self.init(red: Double((valeur >> 16) & 0xFF) / 255,
                  green: Double((valeur >> 8) & 0xFF) / 255,
                  blue: Double(valeur & 0xFF) / 255)
    }
}
