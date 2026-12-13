import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata = { title: "Criar conta · Catraca" };

export default function SignUpPage() {
  return (
    <section className="card auth-card">
      <h1>Criar conta</h1>
      <SignUpForm />
      <p className="muted">
        Já tem conta? <Link href="/entrar">Entrar</Link>
      </p>
    </section>
  );
}
