import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Toaster } from "@/components/ui/sonner";
import { Header } from "@/components/Header";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Страница не найдена</h2>
        <p className="mt-2 text-sm text-muted-foreground">Возможно, проект был удалён или вы перешли по неверной ссылке.</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
            На главную
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight">Что-то пошло не так</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {import.meta.env.PROD
            ? "Пожалуйста, попробуйте ещё раз или вернитесь на главную."
            : error.message}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Попробовать снова
          </button>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "freelancermap — IT проекты на удалёнку" },
      { name: "description", content: "Каталог удалённых IT-проектов и контрактов в Европе. Фильтруйте по категории, ставке, типу занятости." },
      { property: "og:title", content: "freelancermap — IT проекты на удалёнку" },
      { name: "twitter:title", content: "freelancermap — IT проекты на удалёнку" },
      { property: "og:description", content: "Каталог удалённых IT-проектов и контрактов в Европе. Фильтруйте по категории, ставке, типу занятости." },
      { name: "twitter:description", content: "Каталог удалённых IT-проектов и контрактов в Европе. Фильтруйте по категории, ставке, типу занятости." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/8304de1f-196f-4b26-8176-a94d919d5af9/id-preview-c87d9f34--a5ce7cc7-4cb2-4b9e-9f6d-c7dd7e351199.lovable.app-1779730994291.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/8304de1f-196f-4b26-8176-a94d919d5af9/id-preview-c87d9f34--a5ce7cc7-4cb2-4b9e-9f6d-c7dd7e351199.lovable.app-1779730994291.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1"><Outlet /></main>
        <footer className="border-t bg-surface mt-12">
          <div className="mx-auto max-w-7xl px-4 py-6 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
            <span>© {new Date().getFullYear()} freelancermap clone</span>
            <span>Демо-проект на TanStack Start + Lovable Cloud</span>
          </div>
        </footer>
      </div>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}
