import express from 'express';
import dotenv from 'dotenv';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { scrapeEbayProducts } from './src/scraper.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Swagger configuration
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'eBay Product Scraper API',
      version: '1.0.0',
      description: 'API to scrape product listings from eBay using AI',
      contact: {
        name: 'API Support'
      }
    },
    servers: [
      {
        url: `http://localhost:${PORT}`,
        description: 'Development server'
      }
    ]
  },
  apis: ['./server.js'] // Path to the API files
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 message:
 *                   type: string
 *                   example: Ebay Scraper API is running
 */
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Ebay Scraper API is running' });
});

/**
 * @swagger
 * /scrape:
 *   post:
 *     summary: Scrape eBay products from a search URL
 *     tags: [Scraping]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - url
 *             properties:
 *               url:
 *                 type: string
 *                 description: eBay search URL
 *                 example: https://www.ebay.com/sch/i.html?_from=R40&amp;_nkw=nike&amp;_sacat=0&amp;rt=nc&amp;_pgn=1
 *     responses:
 *       200:
 *         description: Successful scraping
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 totalProducts:
 *                   type: integer
 *                   example: 10
 *                 products:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                         example: "Laptop Computer"
 *                       price:
 *                         type: string
 *                         example: "$299.99"
 *                       description:
 *                         type: string
 *                         example: "Brand new laptop..."
 *                       url:
 *                         type: string
 *                         example: "https://www.ebay.com/itm/123456"
 *       400:
 *         description: Bad request - URL is missing or invalid
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "URL is required"
 *                 message:
 *                   type: string
 *                   example: "Please provide an eBay search URL in the request body"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Scraping failed"
 *                 message:
 *                   type: string
 *                   example: "Error message details"
 */
app.post('/scrape', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({
        error: 'URL is required',
        message: 'Please provide an eBay search URL in the request body'
      });
    }

    // Decode HTML entities in URL (e.g., &amp; to &)
    const decodedUrl = url.replace(/&amp;/g, '&').replace(/&amp;/g, '&');

    // Validate eBay URL
    if (!decodedUrl.includes('ebay.com')) {
      return res.status(400).json({
        error: 'Invalid URL',
        message: 'Please provide a valid eBay URL'
      });
    }

    console.log(`Starting scrape for URL: ${decodedUrl}`);
    const products = await scrapeEbayProducts(decodedUrl);

    res.json({
      success: true,
      totalProducts: products.length,
      products: products
    });

  } catch (error) {
    console.error('Scraping error:', error);
    res.status(500).json({
      error: 'Scraping failed',
      message: error.message
    });
  }
});

/**
 * @swagger
 * /scrape:
 *   get:
 *     summary: Scrape eBay products from a search URL (GET method)
 *     tags: [Scraping]
 *     parameters:
 *       - in: query
 *         name: url
 *         required: true
 *         schema:
 *           type: string
 *         description: eBay search URL
 *         example: https://www.ebay.com/sch/i.html?_nkw=laptop
 *     responses:
 *       200:
 *         description: Successful scraping
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 totalProducts:
 *                   type: integer
 *                   example: 10
 *                 products:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                         example: "Laptop Computer"
 *                       price:
 *                         type: string
 *                         example: "$299.99"
 *                       description:
 *                         type: string
 *                         example: "Brand new laptop..."
 *                       url:
 *                         type: string
 *                         example: "https://www.ebay.com/itm/123456"
 *       400:
 *         description: Bad request - URL is missing or invalid
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "URL is required"
 *                 message:
 *                   type: string
 *                   example: "Please provide an eBay search URL as a query parameter: ?url=YOUR_URL"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Scraping failed"
 *                 message:
 *                   type: string
 *                   example: "Error message details"
 */
app.get('/scrape', async (req, res) => {
  try {
    const { url } = req.query;

    if (!url) {
      return res.status(400).json({
        error: 'URL is required',
        message: 'Please provide an eBay search URL as a query parameter: ?url=YOUR_URL'
      });
    }

    // Decode HTML entities in URL (e.g., &amp; to &)
    const decodedUrl = url.replace(/&amp;/g, '&').replace(/&amp;/g, '&');

    // Validate eBay URL
    if (!decodedUrl.includes('ebay.com')) {
      return res.status(400).json({
        error: 'Invalid URL',
        message: 'Please provide a valid eBay URL'
      });
    }

    console.log(`Starting scrape for URL: ${decodedUrl}`);
    const products = await scrapeEbayProducts(decodedUrl);

    res.json({
      success: true,
      totalProducts: products.length,
      products: products
    });

  } catch (error) {
    console.error('Scraping error:', error);
    res.status(500).json({
      error: 'Scraping failed',
      message: error.message
    });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📚 Swagger API Documentation: http://localhost:${PORT}/api-docs`);
  console.log(`📝 API Endpoints:`);
  console.log(`   POST /scrape - Send URL in body: { "url": "YOUR_URL" }`);
  console.log(`   GET /scrape?url=YOUR_URL - Send URL as query parameter`);
  console.log(`   GET /health - Health check endpoint`);
});
