import { ONBOARDING_STEPS } from '@synadex/core';
import { LOCALE_LABELS, type Locale } from '@synadex/shared';
import { Badge, Button, Dialog, Input, ProgressBar, Select, SynadexLogo } from '@synadex/ui';
import { useAppStore } from '../store';

export function OnboardingModal() {
  const onboarding = useAppStore((s) => s.onboarding);
  const updateOnboarding = useAppStore((s) => s.updateOnboarding);
  const finishOnboarding = useAppStore((s) => s.finishOnboarding);
  const skipAllOnboarding = useAppStore((s) => s.skipAllOnboarding);

  const open = !onboarding.completed;
  const stepIdx = Math.max(0, Math.min(ONBOARDING_STEPS.length - 1, onboarding.currentStep));
  const step = ONBOARDING_STEPS[stepIdx]!;
  const progress = Math.round(((stepIdx + 1) / ONBOARDING_STEPS.length) * 100);

  return (
    <Dialog open={open} title={`Setup (${stepIdx + 1}/${ONBOARDING_STEPS.length})`} onClose={() => void skipAllOnboarding()} maxWidth={560}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <ProgressBar value={progress} label="Onboarding progress" />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 600 }}>{step.title}</h3>
          {step.optionalNote && <Badge tone="info">{step.optionalNote}</Badge>}
        </div>
        <p style={{ margin: 0, color: 'var(--sx-text-secondary)', fontSize: '0.875rem' }}>{step.description}</p>

        {step.id === 'welcome' && (
          <div style={{ padding: 14, borderRadius: 'var(--sx-radius-md)', background: 'var(--sx-bg-canvas)', border: '1px solid var(--sx-border-subtle)' }}>
            <SynadexLogo size={32} showWordmark />
            <p style={{ margin: '10px 0 0', fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>
              All data stays locally on your device. Zero account, zero credit card, zero mandatory AI.
              Every nonessential step can be skipped and changed later inside Settings.
            </p>
          </div>
        )}

        {step.id === 'language' && (
          <Select
            aria-label="Interface language"
            value={onboarding.language}
            onChange={(e) => void updateOnboarding({ language: e.target.value as Locale })}
          >
            {(Object.keys(LOCALE_LABELS) as Locale[]).map((loc) => (
              <option key={loc} value={loc}>
                {LOCALE_LABELS[loc]}
              </option>
            ))}
          </Select>
        )}

        {step.id === 'exam' && (
          <Input
            aria-label="Target examination label"
            placeholder="e.g. JEE Advanced, NEET UG, CBSE Class 12, UPSC…"
            value={onboarding.selectedExamLabel}
            onChange={(e) => void updateOnboarding({ selectedExamLabel: e.target.value })}
          />
        )}

        {step.id === 'level' && (
          <Select
            aria-label="Class or preparation level"
            value={onboarding.educationLevel}
            onChange={(e) => void updateOnboarding({ educationLevel: e.target.value })}
          >
            <option value="">Select level (optional)</option>
            <option value="school-6-10">School (Classes 6–10)</option>
            <option value="school-11-12">Senior Secondary (Classes 11–12)</option>
            <option value="dropper">Dropper / Full-time Prep</option>
            <option value="college">College / Higher Education</option>
            <option value="working">Working Aspirant</option>
          </Select>
        )}

        {step.id === 'target-date' && (
          <Input
            type="date"
            aria-label="Target examination date"
            value={onboarding.targetDate}
            onChange={(e) => void updateOnboarding({ targetDate: e.target.value })}
          />
        )}

        {step.id === 'daily-hours' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Input
              type="number"
              min={15}
              max={960}
              step={15}
              aria-label="Daily study minutes"
              value={onboarding.dailyStudyMinutes}
              onChange={(e) => void updateOnboarding({ dailyStudyMinutes: Number(e.target.value) || 60 })}
            />
            <span style={{ fontSize: '0.875rem', color: 'var(--sx-text-secondary)', whiteSpace: 'nowrap' }}>
              minutes / day
            </span>
          </div>
        )}

        {step.id === 'subjects' && (
          <Input
            aria-label="Focus subjects"
            placeholder="Comma-separated, e.g. Physics, Chemistry, Mathematics"
            value={onboarding.subjects.join(', ')}
            onChange={(e) =>
              void updateOnboarding({
                subjects: e.target.value
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean)
              })
            }
          />
        )}

        {step.id === 'mode' && (
          <Select
            aria-label="Preferred study mode"
            value={onboarding.preferredStudyMode}
            onChange={(e) => void updateOnboarding({ preferredStudyMode: e.target.value })}
          >
            <option value="standard">Standard</option>
            <option value="focus">Focus First</option>
            <option value="revision">Revision First</option>
          </Select>
        )}

        {step.id === 'dashboard' && (
          <Select
            aria-label="Dashboard preset"
            value={onboarding.dashboardPreset}
            onChange={(e) => void updateOnboarding({ dashboardPreset: e.target.value })}
          >
            <option value="minimal">Minimal</option>
            <option value="balanced">Balanced</option>
            <option value="comprehensive">Comprehensive</option>
          </Select>
        )}

        {(step.id === 'byoc' || step.id === 'connect' || step.id === 'focus') && (
          <p style={{ margin: 0, padding: 12, borderRadius: 'var(--sx-radius-md)', border: '1px solid var(--sx-border-subtle)', fontSize: '0.8125rem', color: 'var(--sx-text-secondary)' }}>
            Nothing is connected or requested automatically. You can review permissions later once this module ships.
          </p>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 6, flexWrap: 'wrap' }}>
          <Button variant="ghost" onClick={() => void skipAllOnboarding()}>
            Skip setup
          </Button>
          <div style={{ display: 'flex', gap: 8 }}>
            <Button
              disabled={stepIdx === 0}
              onClick={() => void updateOnboarding({ currentStep: stepIdx - 1 })}
            >
              Back
            </Button>
            {stepIdx < ONBOARDING_STEPS.length - 1 ? (
              <Button
                variant="primary"
                onClick={() => void updateOnboarding({ currentStep: stepIdx + 1 })}
              >
                Next
              </Button>
            ) : (
              <Button variant="primary" onClick={() => void finishOnboarding()}>
                Finish
              </Button>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}
