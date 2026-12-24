import { demoAction } from "@/app/actions";
import { Form, Submit, TimeZone } from "./form";

export function DemoButton({ className }: { className?: string }) {
  return (
    <Form action={demoAction}>
      <TimeZone />
      <Submit className={className}>Try it with sample data</Submit>
    </Form>
  );
}
