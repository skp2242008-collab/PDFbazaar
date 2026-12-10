import { connectDB } from "../src/lib/db/mongoose";
import { Category } from "../src/lib/models/Category";
import { Type } from "../src/lib/models/Type";
import { Product } from "../src/lib/models/Product";
import { ProductFile } from "../src/lib/models/ProductFile";
import { User } from "../src/lib/models/User";
import { Order } from "../src/lib/models/Order";
import { Payment } from "../src/lib/models/Payment";
import { Cart } from "../src/lib/models/Cart";
import { ContactEnquiry } from "../src/lib/models/ContactEnquiry";
import { DownloadActivity } from "../src/lib/models/DownloadActivity";
import { ViewDedupe } from "../src/lib/models/ViewDedupe";
import { slugify } from "../src/lib/utils";

try {
  process.loadEnvFile();
} catch {
  // Ignore if .env does not exist; rely on process.env
}

const SEED_CATALOG = [
  {
    name: "NOTES",
    slug: "notes",
    icon: "BookOpen",
    description: "Structured study notes, exam guides, and subject handbooks.",
    order: 1,
    types: [
      "Hindi",
      "English",
      "Mathematics",
      "Computer Science",
      "IT",
      "College",
      "School",
    ],
  },
  {
    name: "PRESENTATION",
    slug: "presentation",
    icon: "Presentation",
    description: "Ready-to-present slide decks, pitch decks, and corporate slides.",
    order: 2,
    types: ["Education", "Business", "Pitch Deck", "Corporate", "Other"],
  },
  {
    name: "SPREADSHEET",
    slug: "spreadsheet",
    icon: "Table",
    description: "Automated Excel & Sheets calculators, trackers, and models.",
    order: 3,
    types: ["Finance", "Education", "Business", "Planner/Tracker", "Other"],
  },
  {
    name: "TEMPLATES",
    slug: "templates",
    icon: "LayoutTemplate",
    description: "Polished templates for resumes, websites, and social media.",
    order: 4,
    types: [
      "Education",
      "Work & Business",
      "Websites",
      "Resume/CV",
      "Social Media",
      "Other",
    ],
  },
];

async function seed() {
  await connectDB();
  await Promise.all([
    Category.syncIndexes(),
    Type.syncIndexes(),
    Product.syncIndexes(),
    ProductFile.syncIndexes(),
    User.syncIndexes(),
    Order.syncIndexes(),
    Payment.syncIndexes(),
    Cart.syncIndexes(),
    ContactEnquiry.syncIndexes(),
    DownloadActivity.syncIndexes(),
    ViewDedupe.syncIndexes(),
  ]);

  for (const cat of SEED_CATALOG) {
    const categoryDoc = await Category.findOneAndUpdate(
      { slug: cat.slug },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          icon: cat.icon,
          description: cat.description,
          order: cat.order,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );

    for (let i = 0; i < cat.types.length; i += 1) {
      const typeName = cat.types[i];
      const typeSlug = slugify(typeName);
      await Type.findOneAndUpdate(
        { categoryId: categoryDoc._id, slug: typeSlug },
        {
          $setOnInsert: {
            name: typeName,
            slug: typeSlug,
            categoryId: categoryDoc._id,
            order: i + 1,
            isActive: true,
          },
        },
        { upsert: true, new: true }
      );
    }
  }

  console.log("PDFBazaar seed completed: 4 categories and starting types ready.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
