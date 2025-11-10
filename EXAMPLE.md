# Contoh Pemanggilan API

Berikut adalah contoh cara memanggil API dengan URL eBay yang diberikan:

**URL Target:**
```
https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1
```

## 1. Menggunakan cURL (Terminal)

### POST Request:
```bash
curl -X POST http://localhost:3000/scrape \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"}'
```

### GET Request:
```bash
curl "http://localhost:3000/scrape?url=https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"
```

## 2. Menggunakan JavaScript/Node.js

### Menggunakan fetch:
```javascript
const url = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';

fetch('http://localhost:3000/scrape', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ url: url })
})
  .then(response => response.json())
  .then(data => {
    console.log('Total products:', data.totalProducts);
    console.log('Products:', data.products);
  })
  .catch(error => console.error('Error:', error));
```

### Menggunakan async/await:
```javascript
async function scrapeProducts() {
  const url = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';
  
  try {
    const response = await fetch('http://localhost:3000/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: url })
    });

    const data = await response.json();
    console.log('Success:', data.success);
    console.log('Total products:', data.totalProducts);
    
    // Tampilkan produk pertama
    if (data.products.length > 0) {
      console.log('\nProduct 1:');
      console.log('Name:', data.products[0].name);
      console.log('Price:', data.products[0].price);
      console.log('Description:', data.products[0].description);
      console.log('URL:', data.products[0].url);
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

scrapeProducts();
```

## 3. Menggunakan Postman

1. **Method:** POST
2. **URL:** `http://localhost:3000/scrape`
3. **Headers:** 
   - `Content-Type: application/json`
4. **Body (raw JSON):**
```json
{
  "url": "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"
}
```

## 4. Menggunakan Axios

```javascript
import axios from 'axios';

const url = 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1';

axios.post('http://localhost:3000/scrape', { url: url })
  .then(response => {
    console.log('Total products:', response.data.totalProducts);
    console.log('Products:', response.data.products);
  })
  .catch(error => {
    console.error('Error:', error.message);
  });
```

## 5. Menggunakan Python (requests)

```python
import requests
import json

url = "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"

response = requests.post(
    "http://localhost:3000/scrape",
    headers={"Content-Type": "application/json"},
    json={"url": url}
)

data = response.json()
print(f"Total products: {data['totalProducts']}")
print(f"Products: {data['products']}")
```

## Response yang Diharapkan

```json
{
  "success": true,
  "totalProducts": 25,
  "products": [
    {
      "name": "Nike Air Max 270",
      "price": "$120.99",
      "description": "Brand new Nike Air Max 270 running shoes...",
      "url": "https://www.ebay.com/itm/123456789"
    },
    {
      "name": "Nike Dri-FIT T-Shirt",
      "price": "$29.95",
      "description": "Authentic Nike Dri-FIT moisture-wicking...",
      "url": "https://www.ebay.com/itm/987654321"
    }
    // ... produk lainnya
  ]
}
```

## Catatan Penting

1. **Pastikan server sudah berjalan:** `npm start`
2. **Pastikan `.env` sudah diisi dengan `DEEPSEEK_API_KEY`**
3. **Proses scraping membutuhkan waktu** karena API akan:
   - Mengunjungi setiap halaman pagination
   - Mengunjungi setiap halaman detail produk
   - Menggunakan AI untuk ekstraksi data
4. **Jika field tidak ditemukan, akan return `'-'`**

## Testing Cepat

Setelah server berjalan, coba di browser atau terminal:

```bash
# Health check
curl http://localhost:3000/health

# Scrape products
curl -X POST http://localhost:3000/scrape \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"}'
```

