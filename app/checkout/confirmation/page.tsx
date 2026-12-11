import Link from "next/link";

export default async function Confirmation({ searchParams }: PageProps<"/checkout/confirmation">) {
  const order = (await searchParams).order;
  return (
    <div className="card mx-auto max-w-lg text-center">
      <p className="text-5xl">✅</p>
      <h1 className="mt-2 text-2xl font-black">Order placed!</h1>
      <p className="mt-2 text-sm text-black/70">
        Order <span className="font-mono font-bold">{order}</span> is on its way (not really - this is a demo).
      </p>
      <Link href="/" className="btn btn-primary mt-5">
        Continue shopping
      </Link>
    </div>
  );
}
