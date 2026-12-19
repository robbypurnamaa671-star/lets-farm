import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CropArt } from '../components/CropArt';
import { Button, Input, cx } from '../components/ui';
import { updateSettings } from '../lib/settings';
import { setDisplayName } from '../db/repo';
import type { CropArt as Art } from '../db/types';

const SLIDES: { title: string; text: string; arts: Art[] }[] = [
  {
    title: 'Welcome to Lets Farm',
    text: 'Discover the joy of growing something of your own.',
    arts: [{ kind: 'leafy', color: '#72B85A', leaf: '#72B85A', bg: ['#EAF5E8', '#F8F7EF'] }],
  },
  {
    title: 'Learn and Grow',
    text: 'Explore crops, learn farming skills, and develop your agricultural knowledge.',
    arts: [
      { kind: 'chili', color: '#D7263D', leaf: '#3F8F3A', bg: ['#FFE3E0', '#FFF6E8'] },
      { kind: 'root', color: '#F2A007', leaf: '#4F9D4D', bg: ['#FFF1D2', '#EEF7E6'] },
    ],
  },
  {
    title: 'Start Your Farming Journey',
    text: 'Build your first farm, track your plants, and celebrate every harvest.',
    arts: [{ kind: 'grain', color: '#E0B84F', leaf: '#6AA84F', bg: ['#FFF4D9', '#E8F5E1'] }],
  },
];

export function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const isName = step === SLIDES.length;

  async function finish(skipName = false) {
    setSaving(true);
    try {
      if (!skipName && name.trim()) await setDisplayName(name);
    } finally {
      updateSettings({ onboardingDone: true });
    }
  }

  return (
    <div className="safe-top mx-auto flex min-h-full max-w-lg flex-col bg-bg px-6" style={{ paddingBottom: 'calc(var(--safe-bottom) + 24px)' }}>
      <div className="flex h-14 items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-extrabold tracking-tight text-primary-strong">
          <img src="./icon.svg" alt="" className="size-7 rounded-lg" />
          Lets Farm
        </div>
        {!isName && (
          <button type="button" className="press rounded-full px-3 py-1.5 text-sm font-semibold text-ink-3" onClick={() => setStep(SLIDES.length)}>
            Skip
          </button>
        )}
      </div>

      {!isName ? (
        <div key={step} className="animate-pop flex flex-1 flex-col">
          <div className="relative mx-auto mt-6 flex aspect-square w-full max-w-[320px] items-center justify-center">
            <div className="absolute inset-4 rounded-full bg-primary-soft" />
            {SLIDES[step].arts.length === 1 ? (
              <CropArt art={SLIDES[step].arts[0]} className="relative size-[78%] drop-shadow-xl" label="" />
            ) : (
              <div className="relative flex gap-3">
                {SLIDES[step].arts.map((a, i) => (
                  <CropArt key={i} art={a} className={cx('size-36 drop-shadow-xl', i === 1 && 'mt-16')} label="" />
                ))}
              </div>
            )}
          </div>
          <div className="mt-8 text-center">
            <h1 className="text-[28px] leading-tight font-extrabold tracking-tight text-ink">{SLIDES[step].title}</h1>
            <p className="mx-auto mt-3 max-w-xs text-base leading-relaxed text-ink-2">{SLIDES[step].text}</p>
          </div>
          <div className="mt-auto pt-8">
            <div className="mb-6 flex justify-center gap-2">
              {SLIDES.map((_, i) => (
                <span key={i} className={cx('h-2 rounded-full transition-all', i === step ? 'w-6 bg-primary' : 'w-2 bg-line')} />
              ))}
            </div>
            <Button block size="lg" onClick={() => setStep(step + 1)} icon={<ArrowRight className="size-5" />}>
              {step === SLIDES.length - 1 ? 'Get started' : 'Next'}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="animate-pop flex flex-1 flex-col"
          onSubmit={(e) => {
            e.preventDefault();
            finish();
          }}
        >
          <div className="mt-10 text-5xl">👋</div>
          <h1 className="mt-4 text-[26px] leading-tight font-extrabold tracking-tight text-ink">What should we call you?</h1>
          <p className="mt-2 text-ink-2">Just a name for your greetings. It stays on this device. No account, no email, no sign-up.</p>
          <div className="mt-6">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name or nickname" maxLength={40} autoComplete="nickname" aria-label="Display name" />
          </div>
          <div className="mt-auto space-y-3 pt-8">
            <Button type="submit" block size="lg" loading={saving} disabled={!name.trim()}>
              Start farming
            </Button>
            <Button variant="ghost" block onClick={() => finish(true)} disabled={saving}>
              Skip for now
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
