// Quick utility script to generate a hashed password
import { scrypt, randomBytes } from "crypto";
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function generatePassword() {
  const password = "123456";
  const hashed = await hashPassword(password);
  console.log(`Hashed password for '${password}': ${hashed}`);
}

generatePassword().catch(console.error);