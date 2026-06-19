# План доработок: Freelance Roles

На основе gap-анализа между требованиями из `docs/freelance_roles.txt` и текущей реализацией.

---

## 1. Финансовый дашборд фрилансера

**Роль:** Фрилансер  
**Приоритет:** High  
**Файлы:** `src/routes/dashboard.finance.tsx` (новый), `src/routes/dashboard.tsx` (добавить ссылку)

### Что нужно:
- Страница `/dashboard/finance` с:
  - Баланс (заработанные средства)
  - История выплат (таблица с датами, суммами, статусами)
  - Кнопка "Запросить выплату" → форма (сумма, метод вывода, комментарий)
- Таблица `payouts` в БД (если ещё нет)
- Методы вывода: карта, Payoneer, крипта и т.д.

### БД:
```sql
-- Таблица выплат
CREATE TABLE payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id),
  amount NUMERIC(12,2) NOT NULL,
  method TEXT NOT NULL, -- 'card', 'payoneer', 'crypto', etc.
  status TEXT NOT NULL DEFAULT 'pending', -- pending, processing, completed, failed
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  processed_at TIMESTAMPTZ
);
```

---

## 2. Финансовый раздел компании

**Роль:** Компания  
**Приоритет:** High  
**Файлы:** `src/routes/dashboard.billing.tsx` (новый)

### Что нужно:
- Страница `/dashboard/billing` с:
  - Пополнение счёта (форма: сумма, метод оплаты)
  - История транзакций (пополнения, платежи по контрактам)
  - Выставление платежа по контракту (сумма, этап/задача, привязка к контракту)
- Таблица `transactions` в БД

### БД:
```sql
CREATE TABLE transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES profiles(id),
  contract_id UUID REFERENCES contracts(id),
  type TEXT NOT NULL, -- 'deposit', 'payment', 'withdrawal', 'refund'
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT DEFAULT 'EUR',
  status TEXT NOT NULL DEFAULT 'pending',
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 3. Выбор исполнителя + предложение контракта

**Роль:** Компания  
**Приоритет:** High  
**Файлы:** `src/routes/dashboard.applications.tsx` (доработка)

### Что нужно:
- В карточке отклика (входящие) добавить кнопки:
  - **Назначить интервью** → модалка с датой/ссылкой
  - **Отправить предложение контракта** → создаёт контракт со статусом `pending`
- При выборе исполнителя — опционально автоматический отказ остальным откликам
- Статус контракта `pending` (ожидает подтверждения фрилансером)

### БД:
```sql
-- Добавить статус pending в contracts
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS offer_message TEXT;
ALTER TABLE contracts ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ;
```

---

## 4. Настройки уведомлений и приватности

**Роль:** Фрилансер + Компания  
**Приоритет:** Medium  
**Файлы:** `src/routes/dashboard.settings.tsx` (новый)

### Что нужно:
- Страница `/dashboard/settings` с:
  - Настройки email-уведомлений (новые проекты, статус отклика, сообщения)
  - Настройки приватности (кто видит email, телефон)
  - Смена пароля
  - Удаление аккаунта

---

## 5. Верификация компании (админ-панель)

**Роль:** Администратор  
**Приоритет:** Medium  
**Файлы:** `src/routes/dashboard.admin.tsx` (доработка вкладки Users)

### Что нужно:
- В карточке пользователя с ролью `company` добавить:
  - Статус верификации (не верифицирован / на проверке / верифицирован / отклонён)
  - Кнопка "Запросить документы"
  - Поле для комментария модератора
- Фильтр по статусу верификации

### БД:
```sql
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS verification_status TEXT DEFAULT 'none';
-- none, pending, verified, rejected
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS verification_comment TEXT;
```

---

## 6. Споры и арбитраж (админ-панель)

**Роль:** Администратор  
**Приоритет:** Medium  
**Файлы:** `src/routes/dashboard.admin.tsx` (новая вкладка Disputes)

### Что нужно:
- Новая вкладка "Споры" в админ-панели
- Список открытых кейсов (фрилансер vs компания)
- Для каждого кейса:
  - Стороны, проект, контракт
  - История сообщений
  - Запросить документы у сторон
  - Вынести решение (в пользу фрилансера / компании / отклонить)
  - Изменить сумму выплаты

### БД:
```sql
CREATE TABLE disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id UUID NOT NULL REFERENCES contracts(id),
  initiator_id UUID NOT NULL REFERENCES profiles(id),
  respondent_id UUID NOT NULL REFERENCES profiles(id),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open', -- open, investigation, resolved, rejected
  resolution TEXT, -- freelancer, company, rejected
  resolution_comment TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE dispute_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  dispute_id UUID NOT NULL REFERENCES disputes(id),
  sender_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  attachment_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 7. Финансовая аналитика (админ-панель)

**Роль:** Администратор  
**Приоритет:** Medium  
**Файлы:** `src/routes/dashboard.admin.tsx` (новая вкладка Finance)

### Что нужно:
- Новая вкладка "Финансы" в админ-панели
- Метрики: оборот платформы, комиссии, количество транзакций
- Графики (можно через recharts)
- Список подозрительных транзакций (флаг `flagged`)
- Настройка комиссий (процент платформы)

### БД:
```sql
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS flagged BOOLEAN DEFAULT false;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS flagged_reason TEXT;

CREATE TABLE platform_settings (
  id INT PRIMARY KEY DEFAULT 1,
  commission_percent NUMERIC(5,2) DEFAULT 5.00,
  min_payout NUMERIC(12,2) DEFAULT 50.00,
  currency TEXT DEFAULT 'EUR',
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 8. Логи и аудит (админ-панель)

**Роль:** Администратор  
**Приоритет:** Low  
**Файлы:** `src/routes/dashboard.admin.tsx` (новая вкладка Audit)

### Что нужно:
- Новая вкладка "Аудит"
- Таблица логов действий модераторов
- Фильтр по пользователю, действию, дате
- Подозрительные паттерны (например, массовые баны)

### БД:
```sql
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES profiles(id),
  action TEXT NOT NULL, -- 'block_user', 'verify_company', 'hide_project', etc.
  target_type TEXT, -- 'user', 'project', 'contract'
  target_id TEXT,
  details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

---

## 9. Массовые рассылки / уведомления (админ-панель)

**Роль:** Администратор  
**Приоритет:** Low  
**Файлы:** `src/routes/dashboard.admin.tsx` (новая вкладка Broadcast)

### Что нужно:
- Форма создания массового уведомления
- Поля: тема, текст, получатели (все / фрилансеры / компании / выбранные ID)
- Отправка через email и/или in-app уведомления

### БД:
```sql
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID REFERENCES profiles(id),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'broadcast', -- broadcast, system, dispute
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE notification_recipients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id UUID NOT NULL REFERENCES notifications(id),
  user_id UUID NOT NULL REFERENCES profiles(id),
  read_at TIMESTAMPTZ,
  UNIQUE(notification_id, user_id)
);
```

---

## 10. Role-based routing guards

**Роль:** Общее  
**Приоритет:** High  
**Файлы:** `src/router.tsx`, новый middleware

### Что нужно:
- Создать `src/lib/route-guards.ts` с функциями:
  - `requireAuth()` — редирект на /login
  - `requireRole('freelancer' | 'company' | 'admin')` — проверка роли
  - `requireFreelancer()` — для /dashboard/profile, /dashboard/portfolio
  - `requireCompany()` — для /dashboard/projects/new, /dashboard/company
  - `requireAdmin()` — для /dashboard/admin
- Интегрировать guards в TanStack Router через `beforeLoad`
- Сейчас проверка ролей есть только для admin (useIsAdmin), для остальных — нет

---

## 11. Редактирование чужого профиля админом

**Роль:** Администратор  
**Приоритет:** Low  
**Файлы:** `src/routes/dashboard.admin.tsx` (доработка UsersTab)

### Что нужно:
- В диалоге пользователя добавить кнопку "Редактировать профиль"
- Открывается форма с полями профиля (только для экстренных случаев)
- Логирование действия в audit_logs

---

## Приоритеты реализации

| # | Задача | Приоритет | Зависимости |
|---|--------|-----------|-------------|
| 1 | Role-based routing guards | 🔴 High | — |
| 2 | Финансовый дашборд фрилансера | 🔴 High | БД: payouts |
| 3 | Финансовый раздел компании | 🔴 High | БД: transactions |
| 4 | Выбор исполнителя + контракт | 🔴 High | — |
| 5 | Настройки уведомлений | 🟡 Medium | — |
| 6 | Верификация компании | 🟡 Medium | БД: profiles |
| 7 | Споры и арбитраж | 🟡 Medium | БД: disputes |
| 8 | Финансовая аналитика | 🟡 Medium | БД: platform_settings |
| 9 | Логи и аудит | 🟢 Low | БД: audit_logs |
| 10 | Массовые рассылки | 🟢 Low | БД: notifications |
| 11 | Редактирование профиля админом | 🟢 Low | БД: audit_logs |

---

## Архитектурная схема маршрутов после доработок

```mermaid
graph TD
    subgraph Public
        A["/"] --> |Лента проектов| A1[ProjectCard]
        B["/projects/$id"] --> |Детали проекта| B1[ApplyForm]
        C["/freelancers"] --> |Каталог| C1[FreelancerCard]
        D["/freelancers/$id"] --> |Профиль| D1[Portfolio + Reviews]
        E["/companies"] --> |Каталог| E1[CompanyCard]
        F["/companies/$id"] --> |Профиль| F1[Projects + Contacts]
    end

    subgraph "Auth Required"
        G["/favorites"] --> |Избранное| G1[SavedProjects]
        H["/dashboard"] --> |Дашборд компании| H1[MyProjects]
    end

    subgraph "Freelancer Zone"
        I["/dashboard/profile"] --> |Анкета| I1[ProfileForm]
        J["/dashboard/portfolio"] --> |Портфолио| J1[PortfolioCRUD]
        K["/dashboard/applications"] --> |Мои отклики| K1[OutgoingTab]
        L["/dashboard/contracts"] --> |Контракты| L1[Active + Completed]
        M["/dashboard/messages"] --> |Чат| M1[Conversations]
        N["/dashboard/finance"] --> |Финансы NEW| N1[Balance + Payouts]
        O["/dashboard/settings"] --> |Настройки NEW| O1[Notifications + Privacy]
    end

    subgraph "Company Zone"
        P["/dashboard/projects/new"] --> |Создать проект| P1[ProjectForm]
        Q["/dashboard/projects/$id/edit"] --> |Редактировать| Q1[ProjectForm]
        R["/dashboard/company"] --> |Профиль компании| R1[CompanyForm]
        S["/dashboard/applications"] --> |Входящие отклики| S1[IncomingTab + Interview + Offer]
        T["/dashboard/contracts"] --> |Контракты| T1[Manage + Review]
        U["/dashboard/messages"] --> |Чат| U1[Conversations]
        V["/dashboard/billing"] --> |Биллинг NEW| V1[Deposit + Payments]
        W["/dashboard/settings"] --> |Настройки NEW| W1[Notifications + Team]
    end

    subgraph "Admin Zone"
        X["/dashboard/admin"] --> |Сводка| X1[StatsTab]
        X --> |Пользователи| X2[UsersTab + VerifyCompany]
        X --> |Проекты| X3[ProjectsTab]
        X --> |Справочники| X4[CatalogTab]
        X --> |Споры NEW| X5[DisputesTab]
        X --> |Финансы NEW| X6[FinanceTab]
        X --> |Аудит NEW| X7[AuditTab]
        X --> |Рассылки NEW| X8[BroadcastTab]
    end
```

---

## Оценка миграций БД

| Миграция | Таблицы | Сложность |
|----------|---------|-----------|
| 1. Финансы фрилансера | `payouts` | Low |
| 2. Финансы компании | `transactions` | Low |
| 3. Выбор исполнителя | ALTER `contracts` | Low |
| 4. Верификация | ALTER `profiles` | Low |
| 5. Споры | `disputes`, `dispute_messages` | Medium |
| 6. Фин. аналитика | ALTER `transactions`, `platform_settings` | Low |
| 7. Аудит | `audit_logs` | Low |
| 8. Рассылки | `notifications`, `notification_recipients` | Medium |