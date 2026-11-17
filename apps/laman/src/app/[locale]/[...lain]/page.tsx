import { notFound } from "next/navigation";

// Semua laluan tidak dikenali di bawah satu lokaliti sampai ke not-found lokaliti itu.
export default function LaluanLain() {
  notFound();
}
