import ProfileEditor from "@/components/profile/ProfileEditor";
import { destination } from "@/lib/onboarding";

export const metadata = { title: "Set up your profile — ScholarPulse" };

export default async function OnboardingPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  return <ProfileEditor next={destination((await searchParams).next)} />;
}
