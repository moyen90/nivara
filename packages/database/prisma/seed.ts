import { PrismaClient, ProductStatus, RoleCode } from '@prisma/client';

const prisma = new PrismaClient();

async function seedRoles(): Promise<void> {
  for (const code of Object.values(RoleCode)) {
    await prisma.role.upsert({
      where: { code },
      update: {},
      create: { code },
    });
  }
}

async function seedInitialCategories(): Promise<Map<string, string>> {
  const categories = [
    {
      name: 'Co-ord sets',
      slug: 'co-ord-sets',
      description: 'Modest co-ord sets for everyday wear.',
    },
    {
      name: 'Customized kurtis',
      slug: 'customized-kurtis',
      description: 'Kurtis with customization options.',
    },
    {
      name: 'Three-piece collections',
      slug: 'three-piece-collections',
      description: 'Premium and made-to-order three-piece collections.',
    },
  ];

  const categoryIds = new Map<string, string>();
  for (const category of categories) {
    const savedCategory = await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        isActive: true,
      },
      create: category,
    });
    categoryIds.set(category.slug, savedCategory.id);
  }

  return categoryIds;
}

async function seedSampleProducts(
  categoryIds: Map<string, string>,
): Promise<void> {
  const sizes = ['S', 'M', 'L', 'XL'] as const;
  const products = [
    {
      categorySlug: 'customized-kurtis',
      name: 'Everyday Cotton A-Line Kurti',
      slug: 'everyday-cotton-a-line-kurti',
      description:
        'A relaxed A-line kurti with an easy everyday fit and thoughtful details.',
      fabric: 'Breathable cotton',
      careInstructions: 'Gentle machine wash with like colours.',
      color: 'Indigo',
      skuPrefix: 'NIV-KURTI-001',
      pricePoisha: 189_000n,
      allowReadyStock: true,
      allowMadeToOrder: false,
    },
    {
      categorySlug: 'customized-kurtis',
      name: 'Sage Block-Print Straight Kurti',
      slug: 'sage-block-print-straight-kurti',
      description:
        'A straight-cut kurti in a soft sage palette, designed for comfortable layering.',
      fabric: 'Cotton voile',
      careInstructions: 'Hand wash separately in cool water.',
      color: 'Sage',
      skuPrefix: 'NIV-KURTI-002',
      pricePoisha: 229_000n,
      allowReadyStock: true,
      allowMadeToOrder: false,
    },
    {
      categorySlug: 'co-ord-sets',
      name: 'Soft Cotton Everyday Co-ord Set',
      slug: 'soft-cotton-everyday-co-ord-set',
      description:
        'A relaxed two-piece set with a longline top and easy straight-leg trousers.',
      fabric: 'Soft cotton',
      careInstructions: 'Gentle machine wash with like colours.',
      color: 'Terracotta',
      skuPrefix: 'NIV-COORD-001',
      pricePoisha: 329_000n,
      allowReadyStock: true,
      allowMadeToOrder: false,
    },
    {
      categorySlug: 'co-ord-sets',
      name: 'Linen-Blend Easy Co-ord Set',
      slug: 'linen-blend-easy-co-ord-set',
      description:
        'A breathable co-ord pairing a modest tunic with comfortable tapered trousers.',
      fabric: 'Linen-cotton blend',
      careInstructions: 'Cool wash; line dry in the shade.',
      color: 'Olive',
      skuPrefix: 'NIV-COORD-002',
      pricePoisha: 389_000n,
      allowReadyStock: true,
      allowMadeToOrder: false,
    },
  ];

  for (const product of products) {
    const categoryId = categoryIds.get(product.categorySlug);
    if (!categoryId) {
      throw new Error(`Missing seeded category: ${product.categorySlug}`);
    }

    const savedProduct = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        name: product.name,
        description: product.description,
        fabric: product.fabric,
        careInstructions: product.careInstructions,
        status: ProductStatus.PUBLISHED,
        allowReadyStock: product.allowReadyStock,
        allowMadeToOrder: product.allowMadeToOrder,
        minPricePoisha: product.pricePoisha,
        category: { connect: { id: categoryId } },
      },
      create: {
        name: product.name,
        slug: product.slug,
        description: product.description,
        fabric: product.fabric,
        careInstructions: product.careInstructions,
        status: ProductStatus.PUBLISHED,
        allowReadyStock: product.allowReadyStock,
        allowMadeToOrder: product.allowMadeToOrder,
        minPricePoisha: product.pricePoisha,
        category: { connect: { id: categoryId } },
      },
    });

    for (const size of sizes) {
      const sku = `${product.skuPrefix}-${size}`;
      await prisma.productVariant.upsert({
        where: { sku },
        update: {
          productId: savedProduct.id,
          name: size,
          size,
          color: product.color,
          pricePoisha: product.pricePoisha,
          isActive: true,
        },
        create: {
          productId: savedProduct.id,
          sku,
          name: size,
          size,
          color: product.color,
          pricePoisha: product.pricePoisha,
        },
      });
    }
  }
}

try {
  await seedRoles();
  const categoryIds = await seedInitialCategories();
  await seedSampleProducts(categoryIds);
  console.info(
    'Seeded Nivara roles, initial categories, and sample kurtis and co-ord sets.',
  );
} finally {
  await prisma.$disconnect();
}
