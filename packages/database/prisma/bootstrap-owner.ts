import { PrismaClient, RoleCode } from '@prisma/client';

const firebaseUid = process.env.ADMIN_BOOTSTRAP_FIREBASE_UID?.trim();
if (!firebaseUid) {
  throw new Error(
    'Set ADMIN_BOOTSTRAP_FIREBASE_UID to the Firebase UID of the owner account.',
  );
}

const prisma = new PrismaClient();

try {
  await prisma.$transaction(async (transaction) => {
    const ownerRole = await transaction.role.findUnique({
      where: { code: RoleCode.OWNER },
    });
    if (!ownerRole) {
      throw new Error('Run the role seed before bootstrapping the owner.');
    }

    const user = await transaction.user.upsert({
      where: { firebaseUid },
      create: {
        firebaseUid,
        emailLookupKey: `firebase:${firebaseUid}`,
        phoneLookupKey: `firebase:${firebaseUid}`,
        roles: {
          create: {
            role: { connect: { id: ownerRole.id } },
          },
        },
        customerProfile: { create: {} },
      },
      update: {},
    });

    await transaction.userRole.upsert({
      where: {
        userId_roleId: {
          userId: user.id,
          roleId: ownerRole.id,
        },
      },
      update: {},
      create: {
        userId: user.id,
        roleId: ownerRole.id,
      },
    });
  });

  console.info('Owner role assigned to the configured Firebase UID.');
} finally {
  await prisma.$disconnect();
}
