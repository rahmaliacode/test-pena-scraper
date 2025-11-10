# eBay Product Scraper API

A Node.js API that scrapes product listings from eBay using AI (Deepseek) to extract structured product data. The API automatically handles pagination and visits each product's detail page to retrieve comprehensive information.

## Features

- 🤖 **AI-Powered Extraction**: Uses Deepseek AI to intelligently extract product data from eBay pages
- 🔄 **Pagination Support**: Automatically scrapes all products across multiple pages
- 📄 **Detail Page Scraping**: Visits each product's detail page to extract full descriptions
- 📊 **JSON Response**: Returns structured JSON data with product name, price, and description
- 🛡️ **Error Handling**: Gracefully handles missing data, returning '-' for unavailable fields
- ⚡ **Fast & Reliable**: Uses Puppeteer for efficient web scraping

## Requirements

- Node.js (v18 or higher)
- npm or yarn
- Deepseek API key ([Get one here](https://platform.deepseek.com/))

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd test-pena
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env` file in the root directory:
```bash
PORT=3000
DEEPSEEK_API_KEY=sk-2f6e04ea681a42c480f706081fda46cf
```

Replace `sk-2f6e04ea681a42c480f706081fda46cf` with my Deepseek API key.

## Usage

### Start the Server

**Production mode:**
```bash
npm start
```

**Development mode (with auto-reload):**
```bash
npm run dev
```

The server will start on `http://localhost:3000` (or the port specified in your `.env` file).

### Interactive API Documentation (Swagger UI)

Once the server is running, you can access the interactive API documentation at:

```
http://localhost:3000/api-docs
```

This Swagger UI provides:
- Complete API endpoint documentation
- Interactive testing interface
- Request/response schemas
- Example requests

### API Endpoints

#### 1. Health Check

**GET** `/health`

Returns the API status.

**Response:**
```json
{
  "status": "ok",
  "message": "Ebay Scraper API is running"
}
```

#### 2. Scrape Products (POST)

**POST** `/scrape`

Scrape products from an eBay search URL.

**Request Body:**
```json
{
  "url": "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"
}
```

**Response:**
```json
{
  "success": true,
  "totalProducts": 25,
  "products": [
    {
      "name": "Nike Air Max 270",
      "price": "$120.99",
      "description": "Brand new Nike Air Max 270...",
      "url": "https://www.ebay.com/itm/123456789"
    },
    {
      "name": "Nike Dri-FIT T-Shirt",
      "price": "$29.95",
      "description": "Authentic Nike Dri-FIT...",
      "url": "https://www.ebay.com/itm/987654321"
    }
  ]
}
```

#### 3. Scrape Products (GET)

**GET** `/scrape?url=YOUR_URL`

Alternative endpoint using query parameters.

**Example:**
```
GET /scrape?url=https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1
```

**Response:** Same as POST endpoint

### Example cURL Requests

```bash
# POST request
curl -X POST http://localhost:3000/scrape \
  -H "Content-Type: application/json" \
  -d '{"url": "https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"}'

# GET request
curl "http://localhost:3000/scrape?url=https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1"
```

### Example JavaScript Request

```javascript
const response = await fetch('http://localhost:3000/scrape', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    url: 'https://www.ebay.com/sch/i.html?_from=R40&_nkw=nike&_sacat=0&rt=nc&_pgn=1'
  })
});

const data = await response.json();
console.log(data);
```

### Testing the API

A test script is included to help you verify the API is working correctly:

```bash
# Make sure the server is running first
npm start

# In another terminal, run the test script
node test-api.js
```

The test script will:
1. Test the health check endpoint
2. Test the POST `/scrape` endpoint
3. Test the GET `/scrape` endpoint
4. Display sample results

**Note:** The scraping process can take several minutes depending on the number of products, so the test script has a 5-minute timeout.

## Data Extraction

The API extracts the following information for each product:

- **name**: Product name/title
- **price**: Product price (e.g., "$120.99", "£29.95")
- **description**: Product description from the seller's detail page
- **url**: Product detail page URL

If any field cannot be extracted or is missing, the API returns `'-'` as the value.

## How It Works

1. **Initial Scraping**: The API receives an eBay search URL and opens it using Puppeteer
2. **AI Link Extraction**: Deepseek AI analyzes the search results page HTML to extract all product listing URLs
3. **Pagination Detection**: The API checks for pagination and automatically navigates through all pages
4. **Product Detail Scraping**: For each product, the API:
   - Visits the product's detail page
   - Extracts the page HTML
   - Uses Deepseek AI to extract product name, price, and description
5. **Data Aggregation**: All product data is collected and returned as a JSON response

## Error Handling

- Missing fields are returned as `'-'`
- Invalid URLs return a 400 error
- Network errors are caught and returned as 500 errors
- The API includes a safety limit of 100 pages to prevent infinite loops

## Project Structure

```
test-pena/
├── src/
│   └── scraper.js       # Main scraping logic with AI integration
├── server.js             # Express API server with Swagger documentation
├── test-api.js           # Test script for API endpoints
├── example-usage.js     # Example usage code snippets
├── package.json          # Dependencies and scripts
├── .env                  # Environment variables (create this)
├── .gitignore           # Git ignore file
├── EXAMPLE.md           # Additional usage examples
└── README.md            # This file
```

## Configuration

You can customize the following settings in your `.env` file:

- **PORT**: Server port (default: 3000)
- **DEEPSEEK_API_KEY**: Your Deepseek API key (required)

Additional settings that can be modified in the code:

- **Max Pages**: Maximum pages to scrape (default: 100, can be changed in `src/scraper.js`)
- **Request Timeout**: Timeout for scraping requests (default: 5 minutes in test script)

### Environment Variables

Create a `.env` file in the root directory:

```env
PORT=3000
DEEPSEEK_API_KEY=your_deepseek_api_key_here
```

**Important:** Never commit your `.env` file to version control. It should be listed in `.gitignore`.

## Troubleshooting

### Issue: "DEEPSEEK_API_KEY is not set"

**Solution**: Make sure you've created a `.env` file in the root directory with your Deepseek API key. The file should look like:
```env
PORT=3000
DEEPSEEK_API_KEY=your_actual_api_key_here
```

### Issue: Server won't start

**Solution**: 
1. Make sure Node.js v18 or higher is installed: `node --version`
2. Install dependencies: `npm install`
3. Check if the port is already in use: `lsof -i :3000`

### Issue: Scraping is slow

**Solution**: This is normal. The API visits each product page individually and uses AI for extraction, which takes time. Be patient for large searches. The process includes:
- Loading search result pages
- Navigating through pagination
- Visiting each product detail page
- AI processing for data extraction

### Issue: Some products return '-'

**Solution**: This happens when the AI cannot extract the data or the page structure has changed. The API is designed to return '-' for missing fields rather than failing. The scraper also has a DOM parsing fallback method.

### Issue: Puppeteer installation issues

**Solution**: If Puppeteer fails to install, try:
```bash
npm install puppeteer --unsafe-perm=true
```

Or install Chrome/Chromium manually and set the `PUPPETEER_SKIP_CHROMIUM_DOWNLOAD` environment variable.

### Issue: "Cannot find module" errors

**Solution**: Make sure all dependencies are installed:
```bash
npm install
```

### Issue: API returns 400 Bad Request

**Solution**: 
- Ensure the URL is a valid eBay search URL
- Check that the URL includes 'ebay.com'
- For GET requests, make sure the URL is properly URL-encoded

### Issue: API returns 500 Internal Server Error

**Solution**:
- Check the server console for detailed error messages
- Verify your Deepseek API key is valid
- Ensure you have a stable internet connection
- Check if eBay is accessible from your network

## Quick Start Guide

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Set up environment variables:**
   ```bash
   # Create .env file
   echo "PORT=3000" > .env
   echo "DEEPSEEK_API_KEY=your_key_here" >> .env
   ```

3. **Start the server:**
   ```bash
   npm start
   ```

4. **Test the API:**
   ```bash
   # In another terminal
   node test-api.js
   ```

5. **Access Swagger UI:**
   Open your browser and go to: `http://localhost:3000/api-docs`

6. **Make your first request:**
   ```bash
   curl http://localhost:3000/health
   ```

## Additional Resources

- **Example Usage**: See `example-usage.js` for code examples
- **More Examples**: Check `EXAMPLE.md` for additional usage patterns
- **API Documentation**: Visit `http://localhost:3000/api-docs` when server is running

## License

MIT

## Contributing

Feel free to submit issues and enhancement requests!

## Support

For issues or questions, please open an issue on the GitHub repository.
