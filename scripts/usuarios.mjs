// Usuarios desde la terminal: para crear la primera admin y para emergencias
// (por ejemplo, si nadie puede entrar al panel). Los vendedores se manejan en el panel.
//
//   node --env-file=.env.local scripts/usuarios.mjs vendedor "Ana López" 123456
//   node --env-file=.env.local scripts/usuarios.mjs admin "María Pérez" maria@correo.com "contraseña-larga"
//   node --env-file=.env.local scripts/usuarios.mjs pin <perfil_id> 654321
//   node --env-file=.env.local scripts/usuarios.mjs lista
//
// Usa la llave secreta (SUPABASE_SECRET_KEY): córrelo solo en tu PC.
import { createHmac, randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SECRET_KEY: secreta, PIN_SECRET: pinSecreto } = process.env;
if (!url || !secreta) salir("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY en .env.local");

const sb = createClient(url, secreta, { auth: { persistSession: false, autoRefreshToken: false } });
const [comando, ...args] = process.argv.slice(2);

function salir(msg) {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

// Copia de src/lib/pin.ts. Si cambian por separado, los vendedores creados aquí no podrán entrar.
function contrasenaDeVendedor(id, pin) {
  if (!pinSecreto || pinSecreto.length < 32) salir("PIN_SECRET falta o es muy corto en .env.local");
  return createHmac("sha256", pinSecreto).update(`${id}:${pin}`).digest("hex");
}

function validarPin(pin) {
  if (!/^\d{6}$/.test(pin ?? "")) salir("El PIN debe tener exactamente 6 dígitos");
}

async function crearPerfil(id, nombre, rol) {
  const { error } = await sb.from("perfiles").insert({ id, nombre, rol });
  if (error) {
    await sb.auth.admin.deleteUser(id);
    salir(`No se pudo crear el perfil: ${error.message}`);
  }
}

if (comando === "vendedor") {
  const [nombre, pin] = args;
  if (!nombre) salir('Uso: vendedor "Nombre" 123456');
  validarPin(pin);
  // Correo interno: nunca recibe mensajes, solo identifica al usuario en Auth.
  const correo = `vendedor-${randomBytes(4).toString("hex")}@vendedores.aguamarinanic.com`;
  const { data, error } = await sb.auth.admin.createUser({
    email: correo,
    password: randomBytes(24).toString("hex"),
    email_confirm: true,
  });
  if (error) salir(`Auth rechazó el usuario: ${error.message}`);
  const id = data.user.id;
  const { error: e2 } = await sb.auth.admin.updateUserById(id, { password: contrasenaDeVendedor(id, pin) });
  if (e2) salir(e2.message);
  await crearPerfil(id, nombre.trim(), "vendedor");
  console.log(`✓ Vendedor "${nombre}" creado (${id})`);
} else if (comando === "admin") {
  const [nombre, correo, contrasena] = args;
  if (!nombre || !correo || !contrasena) salir('Uso: admin "Nombre" correo@x.com "contraseña"');
  if (contrasena.length < 10) salir("Usa una contraseña de al menos 10 caracteres");
  const { data, error } = await sb.auth.admin.createUser({ email: correo, password: contrasena, email_confirm: true });
  if (error) salir(`Auth rechazó el usuario: ${error.message}`);
  await crearPerfil(data.user.id, nombre.trim(), "admin");
  console.log(`✓ Admin "${nombre}" creada (${data.user.id})`);
} else if (comando === "pin") {
  const [id, pin] = args;
  validarPin(pin);
  // Sin esta comprobación, un id equivocado cambiaría la contraseña de la admin.
  const { data: perfil } = await sb.from("perfiles").select("rol").eq("id", id ?? "").maybeSingle();
  if (perfil?.rol !== "vendedor") salir("Ese id no es de un vendedor (revisa con: lista)");
  const { error } = await sb.auth.admin.updateUserById(id, { password: contrasenaDeVendedor(id, pin) });
  if (error) salir(error.message);
  console.log("✓ PIN actualizado");
} else if (comando === "lista") {
  const { data, error } = await sb.from("perfiles").select("id, nombre, rol, activo").order("rol");
  if (error) salir(error.message);
  console.table(data);
} else {
  salir("Comandos: vendedor | admin | pin | lista");
}
