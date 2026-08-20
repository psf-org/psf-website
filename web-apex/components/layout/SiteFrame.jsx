import AnnouncementBar from "./AnnouncementBar";
import Header from "./Header";
import Footer from "./Footer";
import FloatingActions from "@/components/common/FloatingActions";
import TrackPageView from "@/components/common/TrackPageView";

export default function SiteFrame({ children }) {
  return (
    <>
      <div className="topstack">
        <AnnouncementBar />
        <Header />
      </div>
      <main id="main-content">{children}</main>
      <Footer />
      <FloatingActions />
      <TrackPageView />
    </>
  );
}
