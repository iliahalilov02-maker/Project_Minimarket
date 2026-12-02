$products = @(
    @{title="Батон нарезной"; price=60; stock=20; description="Пшеничный, в упаковке, 350–400 г"; image_url="https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80"},
    @{title="Молоко 2,5%"; price=95; stock=30; description="ПЭТ-бутылка, 900 мл"; image_url="https://images.unsplash.com/photo-1550583724-b2692b85b150?w=600&q=80"},
    @{title="Яйцо куриное С1"; price=120; stock=15; description="Упаковка, 10 шт."; image_url="https://images.unsplash.com/photo-1506976785307-8732e854ad03?w=600&q=80"},
    @{title="Гречневая крупа"; price=90; stock=25; description="Ядрица, фасованный пакет, 800 г"; image_url="https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80"},
    @{title="Масло подсолнечное"; price=145; stock=20; description="Рафинированное, 1 л"; image_url="https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&q=80"},
    @{title="Сосиски молочные"; price=250; stock=10; description="Вакуумная упаковка, 400 г"; image_url="https://images.unsplash.com/photo-1585325701956-60dd9c8553bc?w=600&q=80"},
    @{title="Вода питьевая"; price=55; stock=40; description="Без газа, пластиковая бутылка, 1,5 л"; image_url="https://images.unsplash.com/photo-1548839140-29a749e1cf4d?w=600&q=80"},
    @{title="Чай черный"; price=105; stock=15; description="Пакетированный, 25 пакетиков"; image_url="https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=600&q=80"},
    @{title="Туалетная бумага"; price=120; stock=50; description="Двухслойная, упаковка 4 рулона"; image_url="https://images.unsplash.com/photo-1584556812952-905ffd0c611a?w=600&q=80"},
    @{title="Жевательная резинка"; price=50; stock=100; description="Подушечки без сахара, 13 г"; image_url="https://images.unsplash.com/photo-1582058091505-f87a2e55a40f?w=600&q=80"},
    @{title="Сыр Российский"; price=450; stock=8; description="Нарезка, 200 г"; image_url="https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=600&q=80"},
    @{title="Пельмени Сибирские"; price=380; stock=12; description="Заморозка, 800 г"; image_url="https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=600&q=80"},
    @{title="Яблоки сезонные"; price=110; stock=30; description="Свежие, 1 кг"; image_url="https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=600&q=80"},
    @{title="Бананы"; price=90; stock=25; description="Спелые, 1 кг"; image_url="https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=600&q=80"},
    @{title="Шоколад молочный"; price=85; stock=40; description="Плитка, 90 г"; image_url="https://images.unsplash.com/photo-1511381939415-e44015466834?w=600&q=80"},
    @{title="Чипсы картофельные"; price=75; stock=60; description="Сметана и лук, 80 г"; image_url="https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=600&q=80"},
    @{title="Кофе растворимый"; price=320; stock=10; description="Стеклянная банка, 100 г"; image_url="https://images.unsplash.com/photo-1559525839-b184a4d698c7?w=600&q=80"},
    @{title="Кефир 1%"; price=75; stock=15; description="Пакет, 900 мл"; image_url="https://images.unsplash.com/photo-1550583724-b2692b85b150?w=600&q=80"},
    @{title="Печенье овсяное"; price=65; stock=35; description="Упаковка, 200 г"; image_url="https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=600&q=80"},
    @{title="Средство для посуды"; price=150; stock=20; description="Концентрат, 500 мл"; image_url="https://images.unsplash.com/photo-1585671963309-9bb43328b813?w=600&q=80"}
)

$headers = @{ "Content-Type" = "application/json" }

foreach ($item in $products) {
    $json = $item | ConvertTo-Json -Compress
    try {
        Invoke-RestMethod -Uri "http://localhost:8080/products" -Method Post -Headers $headers -Body ([System.Text.Encoding]::UTF8.GetBytes($json))
        Write-Host "Добавлен: $($item.title)" -ForegroundColor Green
    } catch {
        Write-Host "Ошибка при добавлении: $($item.title)" -ForegroundColor Red
    }
}

Write-Host "Готово! Все товары добавлены." -ForegroundColor Cyan