# متجر مستقل بدون Shopify

تم تحويل المشروع ليعمل كمتجر إلكتروني مستقل بالكامل دون أي اعتماد على Shopify.

## المزايا

- خادم Node.js + Express
- API داخلي لإدارة:
  - المنتجات
  - معاينة السلة
  - إنشاء الطلبات
  - رسائل التواصل
- واجهات مستقلة:
  - الصفحة الرئيسية `/`
  - تفاصيل المنتج `/product/:slug`
  - السلة `/cart`
  - إتمام الشراء `/checkout`
  - تواصل معنا `/contact`
- حفظ السلة في المتصفح (`localStorage`)
- حفظ الطلبات والرسائل محلياً في ملفات JSON داخل مجلد `data/`

## التشغيل

```bash
npm install
npm run dev
```

ثم افتح:

`http://localhost:3000`

## بنية المشروع

- `src/server.js` - الخادم ونقاط الـ API
- `data/products.json` - بيانات المنتجات
- `data/orders.json` - يُنشأ تلقائياً عند أول طلب
- `data/messages.json` - يُنشأ تلقائياً عند أول رسالة
- `public/index.html` - الرئيسية
- `public/product.html` - صفحة المنتج
- `public/cart.html` - صفحة السلة
- `public/checkout.html` - صفحة الدفع
- `public/contact.html` - صفحة التواصل
- `public/app.js` - منطق الواجهة الأمامية
- `public/app.css` - تنسيقات الواجهة
- `public/assets` - الأصول المنسوخة من الثيم الأصلي

## نقاط API

- `GET /api/health`
- `GET /api/products`
- `GET /api/products/:slug`
- `POST /api/cart/preview`
- `POST /api/orders`
- `POST /api/contact`

## ملاحظة

ملفات Shopify الأصلية (`layout/`, `sections/`, `snippets/`, `templates/`) ما زالت موجودة داخل المستودع فقط كمرجع، لكن التشغيل الفعلي أصبح مستقلاً.
