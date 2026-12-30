import LandingPage from "@/components/landing/LandingPage";
import GlobalActivity from "@/components/landing/GlobalActivity";

export const dynamic = "force-dynamic";


export default function Page() {
  return (
    <LandingPage>
      <GlobalActivity />
    </LandingPage>
  );
}
