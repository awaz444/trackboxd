import LandingPage from "@/components/landing/LandingPage";
import GlobalActivity from "@/components/landing/GlobalActivity";

export const dynamic = "force-dynamic";


export default function Page({ searchParams }: { searchParams: { auth?: string } }) {
  return (
    <LandingPage recoveringPassword={searchParams.auth === "update-password"}>
      <GlobalActivity />
    </LandingPage>
  );
}
