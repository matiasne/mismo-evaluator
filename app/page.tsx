import { Evaluator } from "@/components/Evaluator";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export default function Page() {
  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>MISMO file evaluator</h1>
          <p>Upload a MISMO 3.4 loan application and Jev checks it, question by question, before it is imported. The Claude model you pick runs the same checks, so you can compare the two: Haiku 5.5 ($0.10 / $0.50 per million input / output tokens), Sonnet 5.5 ($2 / $10) or Opus 5.5 ($4 / $20).</p>
        </div>
        <ThemeSwitch />
      </header>
      <Evaluator />
    </main>
  );
}
