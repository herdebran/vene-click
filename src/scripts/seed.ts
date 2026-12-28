// 1. Cargar variables de entorno ANTES que cualquier otra cosa
import "dotenv/config";
import { ensureSeed } from "../lib/seed";

console.log("🌱 Iniciando proceso de seed para MySQL/MariaDB...");

// Opcional: Verificar que la URL se está leyendo (oculta la contraseña por seguridad)
const dbUrl = process.env.DATABASE_URL;
if (dbUrl) {
  console.log("🔗 Conectando a:", dbUrl.replace(/:([^:@]+)@/, ":***@"));
} else {
  console.error("⚠️ DATABASE_URL no está definida en el archivo .env");
}

ensureSeed()
  .then(() => {
    console.log("✅ Seed completado exitosamente. La base de datos está lista.");
    process.exit(0);
  })
  .catch((error) => {
    console.error("❌ Error fatal al ejecutar el seed:", error);
    process.exit(1);
  });