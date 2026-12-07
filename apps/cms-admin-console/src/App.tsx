import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  Layers,
  LogOut,
  Plus,
  RefreshCw,
  Rocket,
  Shield,
  Trash2,
  Edit3,
  X,
} from "lucide-react";
import { ApiError, cmsApi, ENV_URLS, metricsApi } from "./api";
import type { MetricsSummary, Post, PostStatus, Section, User } from "./types";

const TOKEN_STORAGE_KEY = "simplecms_v2_token";

type BannerState = {
  kind: "success" | "error" | "warning";
  title: string;
  detail: string;
} | null;

type ActiveTab = "posts" | "sections";

const DEMO_ACCOUNTS = [
  {
    role: "Administrador",
    email: "admin@simplecms.mx",
    password: "Admin123!",
    desc: "Control total: publicar, archivar, eliminar borradores (204), secciones y SSG.",
  },
  {
    role: "Editor",
    email: "editor@simplecms.mx",
    password: "Editor123!",
    desc: "Crear y editar publicaciones únicamente en estado BORRADOR.",
  },
  {
    role: "Lector",
    email: "lector@simplecms.mx",
    password: "Lector123!",
    desc: "Lectura de contenido publicado sin permisos de escritura.",
  },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function StatusBadge({ status }: { status: PostStatus }) {
  const styles: Record<PostStatus, string> = {
    PUBLICADO: "bg-emerald-100 text-emerald-800 border-emerald-300",
    BORRADOR: "bg-amber-100 text-amber-800 border-amber-300",
    ARCHIVADO: "bg-slate-200 text-slate-700 border-slate-300",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}>
      {status}
    </span>
  );
}

export default function App() {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const [loginEmail, setLoginEmail] = useState("admin@simplecms.mx");
  const [loginPassword, setLoginPassword] = useState("Admin123!");
  const [loginSubmitting, setLoginSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>("posts");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [posts, setPosts] = useState<Post[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [ssgRunning, setSsgRunning] = useState(false);
  const [banner, setBanner] = useState<BannerState>(null);

  // Post Modal state
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [postTitle, setPostTitle] = useState("");
  const [postSlug, setPostSlug] = useState("");
  const [postSummary, setPostSummary] = useState("");
  const [postContent, setPostContent] = useState("");
  const [postAuthor, setPostAuthor] = useState("");
  const [postCategory, setPostCategory] = useState("General");
  const [postStatus, setPostStatus] = useState<PostStatus>("BORRADOR");
  const [savingPost, setSavingPost] = useState(false);

  // Section Modal state
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingSection, setEditingSection] = useState<Section | null>(null);
  const [secKeyName, setSecKeyName] = useState("");
  const [secTitle, setSecTitle] = useState("");
  const [secSubtitle, setSecSubtitle] = useState("");
  const [secContent, setSecContent] = useState("");
  const [secOrder, setSecOrder] = useState(1);
  const [secActive, setSecActive] = useState(true);
  const [savingSection, setSavingSection] = useState(false);

  const showBanner = (kind: "success" | "error" | "warning", title: string, detail: string) => {
    setBanner({ kind, title, detail });
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setPosts([]);
    setSections([]);
    setBanner(null);
  }, []);

  const loadDashboardData = useCallback(async (authToken: string, filter: string) => {
    setLoadingData(true);
    try {
      const [postsRes, sectionsRes, metricsRes] = await Promise.all([
        cmsApi.listPosts(authToken, filter),
        cmsApi.listSections(authToken),
        metricsApi.getSummary(),
      ]);
      setPosts(postsRes.data);
      setSections(sectionsRes.data);
      setMetrics(metricsRes);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleLogout();
      } else {
        showBanner(
          "error",
          "Error al cargar datos",
          err instanceof Error ? err.message : "No fue posible conectar con cms-core-api.",
        );
      }
    } finally {
      setLoadingData(false);
    }
  }, [handleLogout]);

  useEffect(() => {
    if (!token) {
      setAuthLoading(false);
      return;
    }
    let cancelled = false;
    cmsApi
      .me(token)
      .then((res) => {
        if (!cancelled) {
          setUser(res.data);
          loadDashboardData(token, statusFilter);
        }
      })
      .catch(() => {
        if (!cancelled) handleLogout();
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, statusFilter, loadDashboardData, handleLogout]);

  const performLogin = async (email: string, password: string) => {
    setLoginSubmitting(true);
    setBanner(null);
    try {
      const { data } = await cmsApi.login(email, password);
      localStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
      setToken(data.access_token);
      setUser(data.user);
    } catch (err) {
      showBanner(
        "error",
        "Inicio de sesión fallido",
        err instanceof Error ? err.message : "Verifica tus credenciales y la URL de la API.",
      );
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    performLogin(loginEmail, loginPassword);
  };

  const openCreatePost = () => {
    setEditingPost(null);
    setPostTitle("");
    setPostSlug("");
    setPostSummary("");
    setPostContent("");
    setPostAuthor(user?.full_name || "Equipo Editorial");
    setPostCategory("General");
    setPostStatus("BORRADOR");
    setPostModalOpen(true);
  };

  const openEditPost = (post: Post) => {
    setEditingPost(post);
    setPostTitle(post.title);
    setPostSlug(post.slug);
    setPostSummary(post.summary || "");
    setPostContent(post.content);
    setPostAuthor(post.author);
    setPostCategory(post.category || "General");
    setPostStatus(post.status);
    setPostModalOpen(true);
  };

  const handleSavePost = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingPost(true);
    try {
      const payload = {
        title: postTitle.trim(),
        slug: (postSlug.trim() || slugify(postTitle)).toLowerCase(),
        summary: postSummary.trim(),
        content: postContent.trim(),
        author: postAuthor.trim(),
        category: postCategory.trim() || "General",
        status: user?.role === "editor" ? "BORRADOR" : postStatus,
      };
      if (editingPost) {
        await cmsApi.updatePost(token, editingPost.id, payload);
        showBanner("success", "Publicación actualizada", `Se actualizó "${payload.title}" con Idempotency-Key.`);
      } else {
        await cmsApi.createPost(token, payload);
        showBanner("success", "Publicación creada (201 Created)", `Se creó "${payload.title}" con Idempotency-Key.`);
      }
      setPostModalOpen(false);
      await loadDashboardData(token, statusFilter);
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      showBanner(
        status === 409 ? "warning" : "error",
        status === 409 ? "Conflicto (409 Conflict)" : `Error HTTP ${status || ""}`,
        err instanceof Error ? err.message : "No se pudo guardar la publicación.",
      );
    } finally {
      setSavingPost(false);
    }
  };

  const handleDeletePost = async (post: Post) => {
    if (!token) return;
    try {
      await cmsApi.deletePost(token, post.id);
      setPosts((prev) => prev.filter((item) => item.id !== post.id));
      showBanner(
        "success",
        "Eliminación completada (204 No Content)",
        `El borrador "${post.title}" fue eliminado físicamente.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        showBanner(
          "warning",
          "409 Conflict — Borrado físico bloqueado",
          err.detail || "No se pueden eliminar publicaciones en estado PUBLICADO o ARCHIVADO.",
        );
      } else {
        showBanner(
          "error",
          "No se pudo eliminar",
          err instanceof Error ? err.message : "Error inesperado.",
        );
      }
    }
  };

  const openCreateSection = () => {
    setEditingSection(null);
    setSecKeyName("");
    setSecTitle("");
    setSecSubtitle("");
    setSecContent("");
    setSecOrder(sections.length + 1);
    setSecActive(true);
    setSectionModalOpen(true);
  };

  const openEditSection = (sec: Section) => {
    setEditingSection(sec);
    setSecKeyName(sec.key_name);
    setSecTitle(sec.title);
    setSecSubtitle(sec.subtitle || "");
    setSecContent(sec.content || "");
    setSecOrder(sec.order);
    setSecActive(sec.is_active);
    setSectionModalOpen(true);
  };

  const handleSaveSection = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSection(true);
    try {
      if (editingSection) {
        await cmsApi.updateSection(token, editingSection.id, {
          title: secTitle.trim(),
          subtitle: secSubtitle.trim() || null,
          content: secContent.trim() || null,
          order: secOrder,
          is_active: secActive,
        });
        showBanner("success", "Sección actualizada", `Se actualizó la sección "${editingSection.key_name}".`);
      } else {
        await cmsApi.createSection(token, {
          key_name: secKeyName.trim().toLowerCase(),
          title: secTitle.trim(),
          subtitle: secSubtitle.trim() || null,
          content: secContent.trim() || null,
          order: secOrder,
          is_active: secActive,
        });
        showBanner("success", "Sección creada (201 Created)", `Se creó la sección "${secKeyName}".`);
      }
      setSectionModalOpen(false);
      await loadDashboardData(token, statusFilter);
    } catch (err) {
      showBanner(
        "error",
        "Error al guardar sección",
        err instanceof Error ? err.message : "Error inesperado.",
      );
    } finally {
      setSavingSection(false);
    }
  };

  const handleDeleteSection = async (sec: Section) => {
    if (!token) return;
    try {
      await cmsApi.deleteSection(token, sec.id);
      setSections((prev) => prev.filter((item) => item.id !== sec.id));
      showBanner("success", "Sección eliminada (204 No Content)", `Se eliminó "${sec.key_name}".`);
    } catch (err) {
      showBanner(
        "error",
        "Error al eliminar sección",
        err instanceof Error ? err.message : "Error inesperado.",
      );
    }
  };

  const handleTriggerSsg = async () => {
    if (!token) return;
    setSsgRunning(true);
    try {
      const { data } = await cmsApi.triggerSsgBuild(token);
      showBanner(
        "success",
        "Compilación SSG disparada",
        data?.triggered
          ? `ssg-page-builder respondió HTTP ${data.status_code ?? 201}. Sitios estáticos actualizándose.`
          : `Solicitud procesada (${String(data?.reason ?? "SSG_BUILDER_URL local/remoto")}).`,
      );
    } catch (err) {
      showBanner(
        "error",
        "Error al disparar SSG",
        err instanceof Error ? err.message : "No se pudo contactar a ssg-page-builder.",
      );
    } finally {
      setSsgRunning(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF7EE] text-[#2B2E4A]">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-[#FF5A36] mx-auto mb-3" />
          <p className="font-semibold">Verificando sesión JWT…</p>
        </div>
      </div>
    );
  }

  if (!user || !token) {
    return (
      <div className="min-h-screen bg-[#FFF7EE] text-[#2B2E4A] flex flex-col">
        <header className="border-b border-[#2B2E4A]/10 bg-[#FFF7EE] px-6 py-4">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
            <span className="text-xl font-extrabold tracking-tight" style={{ fontFamily: "Poppins, sans-serif" }}>
              SimpleCMS<span className="text-[#FF5A36]">.v2</span>
            </span>
            <div className="flex flex-wrap gap-3 text-sm font-semibold">
              <a href={ENV_URLS.cmsLanding} target="_blank" rel="noreferrer" className="hover:text-[#FF5A36] flex items-center gap-1">
                Plataforma <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a href={ENV_URLS.devBlog} target="_blank" rel="noreferrer" className="hover:text-[#FF5A36] flex items-center gap-1">
                DevBlog <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a href={ENV_URLS.productLanding} target="_blank" rel="noreferrer" className="hover:text-[#FF5A36] flex items-center gap-1">
                Producto <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <span className="inline-block bg-[#2B2E4A] text-white text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full mb-4">
              Consola Editorial · RBAC JWT
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FF5A36] mb-3">
              Administra contenido y publica sitios estáticos
            </h1>
            <p className="text-[#666A86] mb-6">
              Inicia sesión con tu rol autorizado para gestionar borradores, publicar artículos, editar secciones de landing y disparar compilaciones SSG.
            </p>

            <div className="space-y-3">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setLoginEmail(acc.email);
                    setLoginPassword(acc.password);
                    performLogin(acc.email, acc.password);
                  }}
                  className="w-full text-left p-4 rounded-2xl bg-white border border-[#2B2E4A]/15 hover:border-[#FF5A36] transition shadow-sm flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div>
                    <div className="font-bold text-[#2B2E4A] flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#FF5A36]" />
                      {acc.role} <span className="text-xs font-mono text-[#666A86]">({acc.email})</span>
                    </div>
                    <p className="text-xs text-[#666A86] mt-1">{acc.desc}</p>
                  </div>
                  <span className="text-xs font-bold text-[#FF5A36] shrink-0">Entrar →</span>
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#2B2E4A]/15 p-6 sm:p-8 shadow-lg">
            <h2 className="text-xl font-bold mb-1">Acceso a la Consola</h2>
            <p className="text-xs text-[#666A86] mb-5">
              API conectada: <code className="font-mono">{ENV_URLS.cmsApi}</code>
            </p>

            {banner && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm">
                <strong>{banner.title}:</strong> {banner.detail}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-1">Correo electrónico</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2E4A]/20 focus:outline-none focus:border-[#FF5A36]"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold mb-1">Contraseña</label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#2B2E4A]/20 focus:outline-none focus:border-[#FF5A36]"
                />
              </div>
              <button
                type="submit"
                disabled={loginSubmitting}
                className="w-full py-3 rounded-xl bg-[#FF5A36] hover:bg-[#E54927] text-white font-bold transition cursor-pointer disabled:opacity-60"
              >
                {loginSubmitting ? "Validando credenciales…" : "Iniciar sesión"}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const isAdmin = user.role === "admin";
  const isEditor = user.role === "editor";
  const isLector = user.role === "lector";

  return (
    <div className="min-h-screen bg-[#FFF7EE] text-[#2B2E4A]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#FFF7EE]/95 backdrop-blur border-b border-[#2B2E4A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-xl font-extrabold" style={{ fontFamily: "Poppins, sans-serif" }}>
              SimpleCMS<span className="text-[#FF5A36]">.v2</span>
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-[#2B2E4A] text-white">
              Rol: {user.role}
            </span>
            <span className="hidden sm:inline text-sm text-[#666A86]">{user.full_name}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={ENV_URLS.cmsLanding}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#2B2E4A]/20 hover:border-[#FF5A36] flex items-center gap-1"
            >
              Landing <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={ENV_URLS.devBlog}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#2B2E4A]/20 hover:border-[#FF5A36] flex items-center gap-1"
            >
              DevBlog <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={ENV_URLS.productLanding}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#2B2E4A]/20 hover:border-[#FF5A36] flex items-center gap-1"
            >
              Producto <ExternalLink className="w-3 h-3" />
            </a>

            {!isLector && (
              <button
                type="button"
                onClick={handleTriggerSsg}
                disabled={ssgRunning}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#FF5A36] hover:bg-[#E54927] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Rocket className="w-3.5 h-3.5" />
                {ssgRunning ? "Compilando SSG…" : "Compilar y Publicar SSG"}
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#2B2E4A] text-white hover:bg-[#1d1f33] flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Flujo editorial en 3 pasos del HTML guía */}
        <section className="grid md:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl border-2 border-[#2B2E4A] bg-white">
            <div className="text-xs font-bold uppercase text-[#FF5A36] mb-1">Paso 1 · RBAC JWT</div>
            <h3 className="font-bold text-sm">Acceso con roles</h3>
            <p className="text-xs text-[#666A86] mt-1">
              Sesión activa como <strong>{user.role}</strong>. Los permisos se validan en el servidor y en la interfaz.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#2B2E4A] text-white">
            <div className="text-xs font-bold uppercase text-[#FF5A36] mb-1">Paso 2 · API Idempotente</div>
            <h3 className="font-bold text-sm">Panel editorial &amp; reglas 204/409</h3>
            <p className="text-xs text-slate-300 mt-1">
              Mutaciones con <code className="font-mono">Idempotency-Key</code>. Solo borradores devuelven <code className="font-mono">204</code>; publicados devuelven <code className="font-mono">409</code>.
            </p>
          </div>
          <div className="p-4 rounded-2xl bg-[#FAF0E6] border border-[#2B2E4A]/10">
            <div className="text-xs font-bold uppercase text-[#FF5A36] mb-1">Paso 3 · CDN Estático</div>
            <h3 className="font-bold text-sm">Publicación SSG</h3>
            <p className="text-xs text-[#666A86] mt-1">
              Al publicar o compilar, <code className="font-mono">ssg-page-builder</code> genera HTML/CSS/JS puro hacia CDN.
            </p>
          </div>
        </section>

        {/* Feedback Banner */}
        {banner && (
          <div
            className={`p-4 rounded-2xl border flex items-start justify-between gap-3 ${
              banner.kind === "success"
                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                : banner.kind === "warning"
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-red-50 border-red-300 text-red-900"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {banner.kind === "success" ? (
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-bold text-sm">{banner.title}</div>
                <div className="text-xs mt-0.5">{banner.detail}</div>
              </div>
            </div>
            <button type="button" onClick={() => setBanner(null)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Métricas / Estadísticas */}
        <section className="bg-white rounded-2xl border border-[#2B2E4A]/12 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-base flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF5A36]" /> Telemetría &amp; Métricas Estáticas
            </h2>
            <span className="text-xs text-[#666A86]">
              {metrics ? "Conectado a metrics-service" : "metrics-service sin conexión (modo no bloqueante)"}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-[#FFF7EE] border border-[#2B2E4A]/10">
              <div className="text-xs text-[#666A86]">Visitas totales</div>
              <div className="text-2xl font-extrabold text-[#2B2E4A]">{metrics?.total_visits ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FFF7EE] border border-[#2B2E4A]/10">
              <div className="text-xs text-[#666A86]">Eventos capturados</div>
              <div className="text-2xl font-extrabold text-[#2B2E4A]">{metrics?.total_events ?? 0}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FFF7EE] border border-[#2B2E4A]/10">
              <div className="text-xs text-[#666A86]">DevBlog / Landing</div>
              <div className="text-sm font-bold text-[#2B2E4A] mt-1">
                {metrics?.visits_by_site?.["dev-blog"] ?? 0} / {metrics?.visits_by_site?.["cms-landing"] ?? 0}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-[#FFF7EE] border border-[#2B2E4A]/10">
              <div className="text-xs text-[#666A86]">Publicaciones activas</div>
              <div className="text-2xl font-extrabold text-[#FF5A36]">
                {posts.filter((p) => p.status === "PUBLICADO").length}
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("posts")}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
                activeTab === "posts"
                  ? "bg-[#2B2E4A] text-white"
                  : "bg-white border border-[#2B2E4A]/15 text-[#2B2E4A]"
              }`}
            >
              <FileText className="w-4 h-4" /> Publicaciones ({posts.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("sections")}
              className={`px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer ${
                activeTab === "sections"
                  ? "bg-[#2B2E4A] text-white"
                  : "bg-white border border-[#2B2E4A]/15 text-[#2B2E4A]"
              }`}
            >
              <Layers className="w-4 h-4" /> Secciones Landing ({sections.length})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === "posts" && !isLector && (
              <>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-[#2B2E4A]/15 text-xs font-semibold"
                >
                  <option value="ALL">Todos los estados</option>
                  <option value="BORRADOR">BORRADOR</option>
                  <option value="PUBLICADO">PUBLICADO</option>
                  <option value="ARCHIVADO">ARCHIVADO</option>
                </select>
                <button
                  type="button"
                  onClick={openCreatePost}
                  className="px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E54927] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Nueva Publicación
                </button>
              </>
            )}

            {activeTab === "sections" && isAdmin && (
              <button
                type="button"
                onClick={openCreateSection}
                className="px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E54927] text-white text-sm font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Nueva Sección
              </button>
            )}
          </div>
        </div>

        {/* Content List */}
        {loadingData ? (
          <div className="p-12 text-center text-[#666A86]">Cargando registros desde la API…</div>
        ) : activeTab === "posts" ? (
          <div className="grid gap-3">
            {posts.map((post) => {
              const canEdit = isAdmin || (isEditor && post.status === "BORRADOR");
              return (
                <article
                  key={post.id}
                  className="bg-white rounded-2xl border border-[#2B2E4A]/12 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={post.status} />
                      <span className="text-xs font-mono text-[#666A86]">/{post.slug}</span>
                      <span className="text-xs text-[#666A86]">· {post.author}</span>
                    </div>
                    <h3 className="font-bold text-lg">{post.title}</h3>
                    <p className="text-sm text-[#666A86] line-clamp-2">{post.summary || post.content}</p>
                  </div>

                  {!isLector && (
                    <div className="flex items-center gap-2 shrink-0">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditPost(post)}
                          className="px-3 py-1.5 rounded-lg border border-[#2B2E4A]/20 hover:border-[#FF5A36] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Editar
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post)}
                          title={
                            post.status === "BORRADOR"
                              ? "Eliminar borrador (204 No Content)"
                              : "Intentar borrado físico (409 Conflict)"
                          }
                          className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Eliminar
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
            {posts.length === 0 && (
              <div className="p-10 text-center bg-white rounded-2xl border border-[#2B2E4A]/10 text-[#666A86]">
                No hay publicaciones para mostrar.
              </div>
            )}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {sections.map((sec) => (
              <article key={sec.id} className="bg-white rounded-2xl border border-[#2B2E4A]/12 p-5 shadow-sm flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#FFF2E5] text-[#FF5A36]">
                      {sec.key_name}
                    </span>
                    <span className="text-xs text-[#666A86]">
                      Orden #{sec.order} · {sec.is_active ? "Activa" : "Inactiva"}
                    </span>
                  </div>
                  <h3 className="font-bold text-base">{sec.title}</h3>
                  {sec.subtitle && <div className="text-xs font-semibold text-[#666A86]">{sec.subtitle}</div>}
                  <p className="text-sm text-[#666A86] mt-2">{sec.content}</p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[#2B2E4A]/10">
                    <button
                      type="button"
                      onClick={() => openEditSection(sec)}
                      className="px-3 py-1.5 rounded-lg border border-[#2B2E4A]/20 hover:border-[#FF5A36] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSection(sec)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Eliminar
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Post Modal */}
      {postModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingPost ? "Editar Publicación" : "Nueva Publicación"}</h3>
              <button type="button" onClick={() => setPostModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePost} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Título</label>
                <input
                  required
                  value={postTitle}
                  onChange={(e) => {
                    setPostTitle(e.target.value);
                    if (!editingPost) setPostSlug(slugify(e.target.value));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Slug</label>
                  <input
                    required
                    value={postSlug}
                    onChange={(e) => setPostSlug(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Estado</label>
                  <select
                    value={isEditor ? "BORRADOR" : postStatus}
                    disabled={isEditor}
                    onChange={(e) => setPostStatus(e.target.value as PostStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm disabled:bg-slate-100"
                  >
                    <option value="BORRADOR">BORRADOR</option>
                    <option value="PUBLICADO">PUBLICADO</option>
                    <option value="ARCHIVADO">ARCHIVADO</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Autor</label>
                  <input
                    required
                    value={postAuthor}
                    onChange={(e) => setPostAuthor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Categoría</label>
                  <input
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Resumen</label>
                <input
                  value={postSummary}
                  onChange={(e) => setPostSummary(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Contenido</label>
                <textarea
                  required
                  rows={4}
                  value={postContent}
                  onChange={(e) => setPostContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPostModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingPost}
                  className="px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E54927] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingPost ? "Guardando…" : "Guardar publicación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Section Modal */}
      {sectionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{editingSection ? "Editar Sección" : "Nueva Sección"}</h3>
              <button type="button" onClick={() => setSectionModalOpen(false)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveSection} className="space-y-3">
              {!editingSection && (
                <div>
                  <label className="block text-xs font-bold mb-1">Clave (`key_name`)</label>
                  <input
                    required
                    value={secKeyName}
                    onChange={(e) => setSecKeyName(e.target.value)}
                    placeholder="ej: hero, about, product_hero"
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm font-mono"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Título</label>
                <input
                  required
                  value={secTitle}
                  onChange={(e) => setSecTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Subtítulo</label>
                  <input
                    value={secSubtitle}
                    onChange={(e) => setSecSubtitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Orden</label>
                  <input
                    type="number"
                    value={secOrder}
                    onChange={(e) => setSecOrder(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Contenido</label>
                <textarea
                  rows={3}
                  value={secContent}
                  onChange={(e) => setSecContent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={secActive} onChange={(e) => setSecActive(e.target.checked)} />
                Sección activa
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSectionModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-[#2B2E4A]/20 text-sm font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingSection}
                  className="px-4 py-2 rounded-xl bg-[#FF5A36] hover:bg-[#E54927] text-white text-sm font-bold cursor-pointer disabled:opacity-60"
                >
                  {savingSection ? "Guardando…" : "Guardar sección"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
