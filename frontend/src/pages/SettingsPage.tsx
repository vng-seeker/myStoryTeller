import { motion } from "framer-motion";
import SettingsPanel from "../components/settings/SettingsPanel";

export default function SettingsPage() {
  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 text-center"
      >
        <h2 className="font-display text-3xl font-bold text-primary-dark">
          Réglages
        </h2>
        <p className="mt-2 text-primary-dark/50">
          Configure tes clés API et tes préférences
        </p>
      </motion.div>
      <SettingsPanel />
    </div>
  );
}
