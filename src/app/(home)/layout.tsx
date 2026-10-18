import { Header } from "@/components/Header";

// Home uses the shared masthead, then its own closing band instead of the
// site footer. Other routes stay in the (site) layout and keep that footer.
export default function HomeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-paper text-ink">
      <Header />
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
