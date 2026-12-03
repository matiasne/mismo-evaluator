import { Evaluator } from "@/components/Evaluator";
import { ThemeSwitch } from "@/components/ThemeSwitch";

export default function Page() {
  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>MISMO file evaluator</h1>
          <p>Upload a MISMO 3.4 loan application and Jev checks it, question by question, before it is imported. Claude Haiku runs the same checks, so you can compare the two.</p>
        </div>
        <ThemeSwitch />
      </header>
      <Evaluator />
    </main>
  );
}
