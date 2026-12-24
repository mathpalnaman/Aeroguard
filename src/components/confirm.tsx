import { Form, Submit, type Action } from "./form";

/** A second tap for things that are hard to undo. */
export function Confirm({ id, action, ask, yes, note }: { id: string; action: Action; ask: string; yes: string; note?: string }) {
  return (
    <details>
      <summary className="inline-flex min-h-11 items-center font-bold text-grounded underline decoration-2 underline-offset-4">{ask}</summary>
      <Form action={action} className="mt-1 rounded-sm border-2 border-grounded bg-white p-4">
        <input type="hidden" name="id" value={id} />
        {note && <p className="mb-3">{note}</p>}
        <Submit className="btn-stop">{yes}</Submit>
      </Form>
    </details>
  );
}
