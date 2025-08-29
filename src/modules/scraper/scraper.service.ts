import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as puppeteer from 'puppeteer';

@Injectable()
export class ScraperService {
  constructor(
    @InjectModel('ScrapedProduct') private scrapedProductModel: Model<any>,
  ) {}

  async scrapeJumia(category: string = 'phones'): Promise<any[]> {
    const browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      await page.goto(`https://www.jumia.com.ng/${category}/`, {
        waitUntil: 'networkidle2',
      });

      // Extract product data
      const products = await page.evaluate(() => {
        const items = [];
        document.querySelectorAll('article.prd').forEach((el: any) => {
          const name = el.querySelector('.name')?.textContent?.trim();
          const price = el.querySelector('.prc')?.textContent?.trim();
          const image = el.querySelector('img.img')?.src;
          const link = el.querySelector('a.core')?.href;

          if (name && price && image) {
            items.push({
              name,
              price: parseInt(price.replace(/[^0-9]/g, '')),
              image,
              productUrl: link,
              source: 'jumia',
            });
          }
        });
        return items;
      });

      // Save to database
      for (const product of products) {
        await this.scrapedProductModel.findOneAndUpdate(
          { productUrl: product.productUrl },
          product,
          { upsert: true, new: true },
        );
      }

      return products;
    } finally {
      await browser.close();
    }
  }

  async scrapeKonga(category: string = 'phones'): Promise<any[]> {
    // Similar implementation for Konga
    // For demo, return mock data
    return [
      {
        name: 'iPhone 13 Pro Max',
        price: 850000,
        image: 'https://example.com/iphone.jpg',
        productUrl: 'https://konga.com/product/iphone',
        source: 'konga',
      },
    ];
  }
}
