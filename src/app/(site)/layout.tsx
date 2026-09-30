import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

// CONington's site chrome -- everything under this route group gets the
// masthead header and footer. Pages outside it (e.g. /grognard-con, a
// standalone private-event page) render with none of this.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-paper text-ink">
      <Header />
      <main className="flex flex-1 flex-col">{children}</main>
      <Footer />
    </div>
  );
}
