// =====================================================================
//  Écran principal de l'app iPhone : c'est celui de Capacitor, avec en plus
//  notre plugin « MonPlan » (Apple Santé + widget) branché au démarrage.
//  « npm run ios:preparer » dit à Capacitor d'utiliser cet écran.
// =====================================================================

import UIKit
import Capacitor

class MonPlanViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(MonPlanPlugin())
    }
}
