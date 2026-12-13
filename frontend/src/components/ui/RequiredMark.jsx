// Red asterisk after the label of a field the user must fill in.
export default function RequiredMark() {
  return (
    <span aria-hidden="true" className="ml-0.5 text-red-600">
      *
    </span>
  );
}
