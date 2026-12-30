import { expect, test, type Browser, type Page } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { DEMO_PASSWORD } from "../src/lib/seed";

async function signIn(browser: Browser, login: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  page.on("pageerror", (error) => { throw error; });
  await page.goto("/login");
  await page.getByLabel("Логин").fill(login);
  await page.getByLabel("Пароль").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "Войти" }).click();
  await page.waitForURL(/tenders|market/);
  return page;
}
async function bid(page: Page, amount: string, days: string, defer: string) {
  await page.getByLabel("Сумма, ₸").fill(amount);
  await page.getByLabel("Срок поставки, дней").fill(days);
  await page.getByLabel("Отсрочка платежа, дней").fill(defer);
  await page.getByRole("button", { name: "Подать предложение" }).click();
}

test("от объявления тендера до протокола", async ({ browser }) => {
  const [buyer, first, second] = await Promise.all(["asel", "palletprom", "steples"].map((l) => signIn(browser, l)));

  // Закупщик объявляет тендер. Ошибка не стирает введённое.
  await buyer.getByRole("link", { name: "Объявить тендер" }).click();
  await buyer.getByLabel("Название").fill("Перчатки рабочие");
  await buyer.getByLabel("Количество").fill("500 пар");
  await buyer.getByLabel("Бюджет, ₸").fill("1 000 000");
  await buyer.getByLabel("Куда везти").fill("Алматы, склад");
  await buyer.getByLabel("Цена, %").fill("60");
  await buyer.getByRole("button", { name: "Объявить тендер" }).click();
  await expect(buyer.getByText("должны дать 100, сейчас 90")).toBeVisible();
  await expect(buyer.getByLabel("Название")).toHaveValue("Перчатки рабочие");
  await buyer.getByLabel("Цена, %").fill("70");
  await buyer.getByRole("button", { name: "Объявить тендер" }).click();
  await buyer.waitForURL(/tenders\/\d+$/);
  const id = Number(buyer.url().split("/").pop());

  // Поставщик находит тендер, спрашивает, закупщик отвечает.
  await first.getByLabel("Поиск тендера").fill("перчатки");
  await first.getByRole("button", { name: "Найти" }).click();
  await first.getByRole("link", { name: "Подробнее: Перчатки рабочие" }).click();
  await first.getByRole("button", { name: "Задать вопрос" }).click();
  await first.getByLabel(/Вопрос увидят все/).fill("Какой размер?");
  await first.getByRole("button", { name: "Отправить вопрос" }).click();
  await expect(first.getByText("Ответа пока нет")).toBeVisible();
  await buyer.reload();
  await buyer.getByRole("button", { name: "Ответить" }).click();
  await buyer.getByLabel(/Ответ увидят все/).fill("Девятый");
  await buyer.getByRole("button", { name: "Отправить ответ" }).click();
  await expect(buyer.getByText("Девятый")).toBeVisible();

  // Предложения: ошибка, подача, изменение.
  await bid(first, "2,2 млн", "10", "30");
  await expect(first.getByText("Укажите сумму цифрами")).toBeVisible();
  await expect(first.getByLabel("Срок поставки, дней")).toHaveValue("10");
  await bid(first, "987 654", "10", "30");
  await expect(first.getByText("Предложение подано")).toBeVisible();
  await first.getByRole("button", { name: "Изменить предложение" }).click();
  await first.getByLabel("Сумма, ₸").fill("912 345");
  await first.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(first.getByText("912 345 ₸")).toBeVisible();
  await second.goto(`/market/${id}`);
  await expect(second.getByText("Девятый")).toBeVisible();
  await bid(second, "850000", "20", "0");
  await expect(second.getByText("Предложение подано")).toBeVisible();

  // До срока цены нет даже в исходном ответе сервера, чужие страницы закрыты.
  await buyer.reload();
  await expect(buyer.getByText("2 предложения")).toBeVisible();
  const html = (await (await buyer.request.get(`/tenders/${id}`)).text()) + (await (await buyer.request.get("/journal")).text());
  expect(html).not.toMatch(/912.?345|850.?000/);
  expect(await (await second.request.get(`/market/${id}`)).text()).not.toMatch(/912.?345/);
  await second.goto(`/tenders/${id}`);
  await second.waitForURL(/market$/);
  await second.goto(`/market/${id}`);

  // Срок наступает. Форма, открытая до срока, уже не принимается.
  await second.getByRole("button", { name: "Изменить предложение" }).click();
  await second.getByLabel("Сумма, ₸").fill("1");
  const db = new DatabaseSync("data/e2e.db");
  db.prepare("UPDATE tenders SET deadline = ? WHERE id = ?").run(Date.now() - 1000, id);
  db.close();
  await second.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(second.getByText("Приём закрыт, предложение не принято")).toBeVisible();

  // Закупщик выбирает не лучший балл: нужна причина, потом подтверждение.
  await buyer.goto("/tenders");
  await buyer.getByRole("link", { name: "Сравнить: Перчатки рабочие" }).click();
  await buyer.getByRole("button", { name: "Самая низкая цена" }).click();
  await expect(buyer.getByRole("heading", { name: "СтепьЛес" })).toBeVisible();
  await buyer.getByRole("button", { name: "Выбрать победителя" }).click();
  await buyer.getByRole("button", { name: "Подтвердить выбор" }).click();
  await expect(buyer.getByText("Напишите причину")).toBeVisible();
  await buyer.getByLabel("Почему не лучший балл").fill("Важнее цена");
  await buyer.getByRole("button", { name: "Подтвердить выбор" }).click();
  await buyer.waitForURL(/protocol$/);
  await expect(buyer.getByText("Важнее цена")).toBeVisible();
  await expect(buyer.getByText("Асель Н.: выбран победитель: СтепьЛес")).toBeVisible();

  // Участники видят итог, имени победителя проигравший не видит.
  await second.goto("/bids");
  await expect(second.getByRole("row", { name: /Перчатки/ })).toContainText("Вы победили");
  await first.goto(`/market/${id}`);
  await expect(first.getByText("Выбрали другого поставщика")).toBeVisible();
  expect(await first.content()).not.toContain("СтепьЛес");
});

test("черновик, отмена, справка, закладка", async ({ browser }) => {
  const buyer = await signIn(browser, "asel");
  await buyer.goto("/tenders/new");
  await buyer.getByLabel("Название").fill("Черновик перчаток");
  await buyer.getByRole("button", { name: "Сохранить черновик" }).click();
  await buyer.getByRole("link", { name: "Черновик перчаток" }).click();
  await expect(buyer.getByLabel("Название")).toHaveValue("Черновик перчаток");
  await buyer.goto("/tenders?q=скотч");
  await buyer.getByRole("link", { name: "Скотч упаковочный" }).click();
  await buyer.getByRole("button", { name: "Отменить тендер" }).click();
  await buyer.getByLabel("Почему отменяете").fill("Закупка не нужна");
  await buyer.getByRole("button", { name: "Отменить тендер" }).click();
  await expect(buyer.getByRole("heading", { name: "Тендер отменён" })).toBeVisible();

  const supplier = await signIn(browser, "taraservis");
  await supplier.getByRole("button", { name: "Сохранить: Стрейч" }).click();
  await expect(supplier.getByRole("button", { name: "Сохранить: Стрейч" })).toHaveAttribute("aria-pressed", "true");
  await supplier.goto("/company");
  await supplier.locator("input[type=file]").setInputFiles({ name: "справка.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test") });
  await supplier.getByRole("button", { name: "Загрузить справку" }).click();
  const link = supplier.getByRole("link", { name: "справка.pdf" });
  await expect(link).toBeVisible();
  const file = await supplier.request.get((await link.getAttribute("href"))!);
  expect(file.headers()["content-type"]).toBe("application/pdf");
  expect((await supplier.request.get("/certificate/1")).status()).toBe(404);
});

test("на узких экранах ничего не вылезает за край", async ({ browser }) => {
  for (const [login, paths] of [["asel", ["/tenders", "/tenders/new", "/tenders/11", "/tenders/1/protocol", "/suppliers", "/journal"]], ["palletprom", ["/market", "/market/7", "/bids", "/company"]]] as const) {
    const page = await signIn(browser, login);
    for (const path of paths) {
      await page.goto(path);
      for (const width of [1100, 375]) {
        await page.setViewportSize({ width, height: 800 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} ${width}`).toBeLessThanOrEqual(0);
      }
    }
  }
});
