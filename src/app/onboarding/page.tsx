import type { Metadata } from 'next';
import { OnboardingView } from './onboarding-view';

export const metadata: Metadata = {
  title: { absolute: 'Finish your onboarding — Real Chassis Check' },
  description:
    'Choose your account type, complete your details and submit your KYC information for review.',
  robots: { index: false, follow: false },
};

export default function OnboardingPage() {
  return <OnboardingView />;
}
