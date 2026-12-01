import { LoginForm } from "./LoginForm";

export const metadata = { title: "Cut 26" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6">
      <h1 className="text-4xl font-black tracking-tight">Cut 26</h1>
      <p className="mt-2 text-zinc-400">Enter your passcode.</p>
      <LoginForm next={typeof next === "string" ? next : "/"} />
    </main>
  );
}
