import { useState } from "react";
import LandingPage from "./pages/LandingPage";
import ReportPage from "./pages/ReportPage";
import StatusPage from "./pages/StatusPage";
import ActiveEventsPage from "./pages/ActiveEventsPage";
import AdminPage from "./pages/Adminpage";
import VolunteerPage from "./pages/VolunteerPage";
import "./styles/globals.css";

export default function App() {
  const [page, setPage] = useState("landing");
  const [pageData, setPageData] = useState(null);

  const navigate = (p, data = null) => {
    setPage(p);
    setPageData(data);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      {page === "landing"   && <LandingPage navigate={navigate} />}
      {page === "report"    && <ReportPage  navigate={navigate} />}
      {page === "status"    && <StatusPage  navigate={navigate} report={pageData} />}
      {page === "events"    && <ActiveEventsPage navigate={navigate} />}
      {page === "admin"     && <AdminPage   navigate={navigate} />}
      {page === "volunteer" && <VolunteerPage navigate={navigate} />}
    </div>
  );
}
