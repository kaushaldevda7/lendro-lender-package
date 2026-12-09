/**
 * The check: four steps on one page. Everything the user adds is kept in this page's memory only.
 * Closing or reloading the page clears it.
 */

import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ReadFile } from "../forms/readFile";
import { askPaid, askRefund, browserStore, clearHeld, held, hold, paidIdFrom, type Unlock } from "./held";
import { EMPTY_FORM, SAMPLE_FORM, type LoanForm } from "./loanForm";
import { LoanStep } from "./LoanStep";
import { ResultsStep } from "./ResultsStep";
import { buildReview, type Changes } from "./review";
import { ReviewStep } from "./ReviewStep";
import { fromSavedText, toSavedText } from "./saved";
import { send } from "./signal";
import { STEPS, stepTitle, type Step } from "./steps";
import { Upload, type LoadedFile } from "./Upload";

const SIGNAL = { Upload: "upload", Review: "review", Loan: "loan", Results: "results" } as const;

function Header({ step, reached, go }: { step: Step; reached: number; go: (step: Step) => void }) {
  return (
    <header style="background: #FFFFFF; border-bottom: 1px solid #E3E6EA">
      <div style="max-width: 1120px; margin: 0 auto; padding: 16px 32px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 16px">
        <a href="/" style="font-size: 20px; font-weight: 700; letter-spacing: -0.02em; color: #0F1B2D; text-decoration: none">
          Lendro
        </a>
        <ol aria-label="Steps" style="margin: 0; padding: 0; list-style: none; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 24px; font-size: 14px">
          {STEPS.map((name, i) => (
            <li key={name} aria-current={name === step ? "step" : undefined}>
              {name === step ? (
                <span style="font-weight: 700; color: #0B6B4F">{i + 1} {name}</span>
              ) : i <= reached ? (
                <button type="button" onClick={() => go(name)} style="min-height: 44px; padding: 0; border: 0; background: transparent; color: #46515F; font: 500 14px Inter, system-ui, sans-serif; cursor: pointer">
                  {i + 1} {name}
                </button>
              ) : (
                <span style="color: #5B6675">{i + 1} {name}</span>
              )}
            </li>
          ))}
        </ol>
        <span style="display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: #46515F">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0B6B4F" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="4" y="11" width="16" height="10" rx="2"></rect>
            <path d="M8 11V7a4 4 0 0 1 8 0v4"></path>
          </svg>
          Files stay on this computer
        </span>
      </div>
    </header>
  );
}

export function App() {
  const [step, setStep] = useState<Step>("Upload");
  const [reached, setReached] = useState(0);
  const [files, setFiles] = useState<LoadedFile[]>([]);
  const [changes, setChanges] = useState<Changes>({});
  const [form, setForm] = useState<LoanForm>(EMPTY_FORM);

  // Set when the browser comes back from Stripe's payment page with its checkout session id.
  const [paidId] = useState(() => paidIdFrom(window.location.search));
  const [unlock, setUnlock] = useState<Unlock | null>(paidId ? "checking" : null);
  const [isHeld, setIsHeld] = useState(false);

  useEffect(() => {
    send({ e: "upload" });
    // The check that was held in this browser while the user paid, or left here on an earlier visit.
    const text = held(browserStore(), Date.now());
    const saved = text === null ? null : fromSavedText(text);
    if (saved) {
      setFiles(saved.files);
      setChanges(saved.changes);
      setForm(saved.form);
      setIsHeld(true);
      if (paidId) {
        setReached(3);
        setStep("Results");
      }
    }
    if (paidId) void askPaid(paidId).then(setUnlock);
  }, []);

  // When the step changes, the tab's title names it and the keyboard's place moves to its heading. Without this the
  // place is lost when the button that was pressed leaves the screen, and a screen reader says nothing.
  const firstStep = useRef(true);
  useEffect(() => {
    document.title = stepTitle(step);
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    const heading = document.querySelector<HTMLElement>("main h1");
    if (heading) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
    window.scrollTo(0, 0);
  }, [step]);

  const deleteHeld = () => {
    clearHeld(browserStore());
    setIsHeld(false);
  };

  const read = useMemo<ReadFile[]>(() => files.flatMap((f) => (f.dropped.kind === "unopenable" ? [] : [f.dropped])), [files]);
  const review = useMemo(() => buildReview(read), [read]);

  const go = (next: Step) => {
    const index = STEPS.indexOf(next);
    if (index > reached) {
      setReached(index);
      send({ e: SIGNAL[next] });
    }
    setStep(next);
  };

  return (
    <div style="min-height: 100vh; background: #F6F7F8">
      <div role="region" aria-label="Preview notice" style="background: #0F1B2D; color: #FFFFFF; font-size: 14px; line-height: 1.5; text-align: center; padding: 10px 16px">
        Preview. Payments here are in test mode: no real money is taken.
      </div>
      <Header step={step} reached={reached} go={go} />
      {unlock === "paid" && step !== "Results" && (
        <div role="status" style="max-width: 760px; margin: 24px auto 0; padding: 14px 16px; box-sizing: border-box; background: #E8F3EF; border: 1px solid #0B6B4F; border-radius: 10px; font-size: 15px; line-height: 1.5">
          Your payment is confirmed. Add your returns or open your saved check, and the full package will be ready on the Results step.
        </div>
      )}
      {step === "Upload" && (
        <Upload
          files={files}
          setFiles={(update) => {
            setFiles(update);
            // Typed corrections belong to the files they were made on.
            setChanges({});
            setReached(0);
          }}
          onSamples={() => setForm(SAMPLE_FORM)}
          onOpenSaved={(fileText) => {
            const saved = fromSavedText(fileText);
            if (!saved) return false;
            setFiles(saved.files);
            setChanges(saved.changes);
            setForm(saved.form);
            setReached(0);
            return true;
          }}
          onContinue={() => go("Review")}
        />
      )}
      {step === "Review" && <ReviewStep review={review} changes={changes} setChanges={setChanges} onBack={() => go("Upload")} onNext={() => go("Loan")} />}
      {step === "Loan" && <LoanStep form={form} setForm={setForm} onBack={() => go("Review")} onNext={() => go("Results")} />}
      {step === "Results" && (
        <ResultsStep
          review={review}
          changes={changes}
          form={form}
          setForm={setForm}
          sampleOnly={files.length > 0 && files.every((f) => f.sample)}
          savedText={() => toSavedText({ files, changes, form }, new Date())}
          unlock={unlock}
          isHeld={isHeld}
          onDeleteHeld={deleteHeld}
          onRefund={async () => {
            if (!paidId) return "not possible";
            const answer = await askRefund(paidId);
            if (answer === "refunded") setUnlock("refunded");
            return answer;
          }}
          onPay={() => {
            // The numbers stay in this browser while the user is on Stripe's page.
            setIsHeld(hold(browserStore(), toSavedText({ files, changes, form }, new Date()), Date.now()));
            send({ e: "price" });
            window.location.assign("/pay");
          }}
          onBack={() => go("Loan")}
        />
      )}
    </div>
  );
}
