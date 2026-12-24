// Display hints on the demo app picker. Full model instructions stay with the agent.
(() => {
  const hints = new Map([
    ['wordstat', 'Введите «антивирус для бизнеса» и нажмите «Исследовать спрос». В результатах появятся формулировки запросов и их частотность.'],
    ['Google Trends', 'Сравните Astra Linux и Kaspersky Endpoint Security. Нажмите «Показать интерес», чтобы увидеть обе фразы на общей шкале от 0 до 100.'],
    ['metrika-analyst', 'В разделе «Сравнить другие периоды» задайте две недели и нажмите «Сравнить». Ниже появятся оба индекса заказов и изменение в процентах.'],
    ['Market Watch', 'Введите артикул 117-B2Y-000030-23-RU1 в поиске каталога. Сравните цены Softline и SoftMagazin в строках результатов.'],
    ['Web Scraper', 'Нажмите «Подробнее» у SoftMap. В разделе «Последний сохранённый пример» указаны товар, дата снимка и цена.'],
    ['Product Manager', 'Откройте вкладку «Утро» и выберите отклонение Kaspersky Endpoint Security. Проверьте величину изменения и товар для сравнения.'],
    ['Competitor Research', 'Форма «Новое исследование» сохраняет исходные данные. Чтобы получить план, в чате попросите сравнить AIfence и Kaspersky для корпоративной ИБ.'],
    ['Baserow', 'Откройте «All workspaces», чтобы увидеть доступные вам таблицы. Если список пуст, предложения и цены можно посмотреть в Market Watch.']
  ]);
  function update() {
    if (location.pathname !== '/agents') return;
    for (const card of document.querySelectorAll('main .app-card-titles')) {
      const hint = hints.get(card.querySelector('h3')?.textContent.trim());
      const description = card.querySelector('.app-description');
      if (hint && description && description.textContent !== hint) {
        description.textContent = hint;
        description.title = hint;
      }
    }
  }
  new MutationObserver(update).observe(document.body, {childList: true, subtree: true});
  update();
})();
