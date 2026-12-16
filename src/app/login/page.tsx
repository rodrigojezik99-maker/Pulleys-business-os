import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Ingresar" };

async function LoginBody({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return (
    <>
      {params.motivo === "inactivo" && (
        <p className="mb-4 rounded-lg bg-muted p-3 text-sm text-danger">
          Tu usuario está desactivado. Pedile a otro integrante que lo reactive.
        </p>
      )}
      <LoginForm next={next} />
    </>
  );
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <Image src="/logo.png" alt="Logo de Pulleys" width={44} height={44} className="size-11 rounded-xl" priority />
          <div>
            <h1 className="font-semibold">Pulleys Business OS</h1>
            <p className="text-sm text-fg-soft">Ingresás una sola vez en este dispositivo.</p>
          </div>
        </div>
        <Suspense fallback={<LoginForm />}>
          <LoginBody searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
