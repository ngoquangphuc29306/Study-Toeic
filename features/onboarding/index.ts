export { OnboardingChecklistCard } from './components/OnboardingChecklistCard';
export { OnboardingGuideModal, type GuideModalTab } from './components/OnboardingGuideModal';
export { OnboardingSpotlightTour } from './components/OnboardingSpotlightTour';
export { AI_EXCEL_PROMPT, ONBOARDING_TOUR_STEPS } from './data/aiExcelPrompt';
export {
  STARTER_COLLECTION_TITLE,
  STARTER_COLLECTION_DESCRIPTION,
  STARTER_TOPIC_TITLE,
  STARTER_TOPIC_DESCRIPTION,
  STARTER_VOCABULARIES,
} from './data/starterPack';
export {
  hasCompletedOnboardingTour,
  markOnboardingTourCompleted,
  isOnboardingChecklistDismissed,
  dismissOnboardingChecklist,
  hasPlayedOnboardingGame,
  markOnboardingGamePlayed,
  shouldAutoStartOnboardingTour,
} from './storage';
