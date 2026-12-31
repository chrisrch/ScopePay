import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AuthProvider } from "./auth/AuthContext";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import "./styles.css";
import "./styles/ui.css";
import "./styles/public.css";
import "./styles/app.css";
import "./styles/deliverables.css";
import "./styles/users.css";
import "./styles/search.css";
import "./styles/profile.css";
import "./styles/roadmap.css";
import "./styles/login-demo.css";
import "./styles/messages.css";
import ProtectedRoute from "./components/ProtectedRoute";
import Projects from "./pages/Projects";
import NewProject from "./pages/NewProject";
import ProjectDetail from "./pages/ProjectDetail";
import Share from "./pages/Share";
import Deliverables from "./pages/Deliverables";
import Users from "./pages/Users";
import Search from "./pages/Search";
import UserProfile from "./pages/UserProfile";
import RoadmapNotice from "./components/RoadmapNotice";
import Messages from "./pages/Messages";
import { ChatProvider } from "./context/ChatContext";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ChatProvider>
        <RoadmapNotice />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/share/:token" element={<Share />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/new" element={<NewProject />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/deliverables" element={<Deliverables />} />
            <Route path="/users" element={<Users />} />
            <Route path="/users/:id" element={<UserProfile />} />
            <Route path="/search" element={<Search />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/messages/:conversationId" element={<Messages />} />
          </Route>
        </Routes>
        </ChatProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
