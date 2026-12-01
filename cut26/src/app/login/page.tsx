import { Monogram, Rule } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import { COPY } from "@/lib/copy";
import { LoginForm } from "./LoginForm";

export const metadata = { title: APP_NAME };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-6">
      <Monogram size={88} />
      <h1 className="ink mt-5 text-[60px] text-bone">{APP_NAME}</h1>
      <div className="mt-4">
        <Rule kind="slash" />
      </div>
      <p className="mt-4 text-ash">{COPY.login.sub}</p>
      <LoginForm next={typeof next === "string" ? next : "/"} />
    </main>
  );
}
