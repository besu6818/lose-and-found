import bcrypt from 'bcryptjs';
import {
    DEFAULT_CATEGORIES,
    DEFAULT_LOCATIONS,
    connectDatabase,
    disconnectDatabase,
} from '../config';
import {
    AuditLog,
    Category,
    Claim,
    DEFAULT_SETTINGS,
    Item,
    ItemReturn,
    Location,
    Match,
    Notification,
    SystemSetting,
    User,
} from '../models';
import { generateRef, runMatchingForAllOpenLostItems } from '../services';

const RESET = process.argv.includes('--reset');

const CREDENTIALS = {
    admin: { email: 'admin@lostfound.edu', password: 'Admin@123' },
    security: { email: 'security@lostfound.edu', password: 'Security@123' },
    student: { email: 'student@lostfound.edu', password: 'Student@123' },
};

function daysAgo(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date;
}

async function upsertUser(input: {
    fullName: string;
    email: string;
    phone: string;
    organizationId?: string;
    role: 'user' | 'security' | 'admin';
    password: string;
}) {
    const existing = await User.findOne({ email: input.email });
    if (existing) return existing;

    return User.create({
        fullName: input.fullName,
        email: input.email,
        phone: input.phone,
        organizationId: input.organizationId,
        role: input.role,
        passwordHash: await bcrypt.hash(input.password, 10),
    });
}

async function seedReferenceData(): Promise<void> {
    for (const category of DEFAULT_CATEGORIES) {
        await Category.findOneAndUpdate(
            { slug: category.slug },
            { $setOnInsert: category },
            { upsert: true, new: true }
        );
    }

    for (const location of DEFAULT_LOCATIONS) {
        await Location.findOneAndUpdate(
            { name: location.name },
            { $setOnInsert: location },
            { upsert: true, new: true }
        );
    }

    await SystemSetting.findOneAndUpdate(
        { key: 'global' },
        { $setOnInsert: DEFAULT_SETTINGS },
        { upsert: true, new: true }
    );
}

async function main(): Promise<void> {
    await connectDatabase();

    if (RESET) {
        await Promise.all([
            Item.deleteMany({}),
            Claim.deleteMany({}),
            Match.deleteMany({}),
            Notification.deleteMany({}),
            ItemReturn.deleteMany({}),
            AuditLog.deleteMany({}),
        ]);
        // eslint-disable-next-line no-console
        console.log('[seed] cleared items, claims, matches, notifications, returns and audit logs');
    }

    await seedReferenceData();

    const admin = await upsertUser({
        fullName: 'System Administrator',
        email: CREDENTIALS.admin.email,
        phone: '+1 555 0100',
        organizationId: 'ADM-001',
        role: 'admin',
        password: CREDENTIALS.admin.password,
    });

    const officer = await upsertUser({
        fullName: 'Dana Mensah',
        email: CREDENTIALS.security.email,
        phone: '+1 555 0110',
        organizationId: 'SEC-101',
        role: 'security',
        password: CREDENTIALS.security.password,
    });

    const studentOne = await upsertUser({
        fullName: 'Ama Boateng',
        email: CREDENTIALS.student.email,
        phone: '+1 555 0201',
        organizationId: 'STU-2026-0142',
        role: 'user',
        password: CREDENTIALS.student.password,
    });

    const studentTwo = await upsertUser({
        fullName: 'Liam Osei',
        email: 'liam.osei@lostfound.edu',
        phone: '+1 555 0202',
        organizationId: 'STU-2026-0188',
        role: 'user',
        password: CREDENTIALS.student.password,
    });

    const studentThree = await upsertUser({
        fullName: 'Priya Nair',
        email: 'priya.nair@lostfound.edu',
        phone: '+1 555 0203',
        organizationId: 'STU-2026-0231',
        role: 'user',
        password: CREDENTIALS.student.password,
    });

    if ((await Item.countDocuments()) > 0) {
        // eslint-disable-next-line no-console
        console.log('[seed] items already exist, skipping sample data (use --reset to rebuild)');
        await disconnectDatabase();
        return;
    }

    const categories = await Category.find();
    const locations = await Location.find();
    const categoryBySlug = (slug: string) => categories.find((c) => c.slug === slug)!;
    const locationByName = (name: string) => locations.find((l) => l.name === name)!;

    const sampleItems = [
        {
            itemType: 'LOST' as const,
            itemName: 'Black iPhone 13',
            category: categoryBySlug('electronics')._id,
            description: 'Lost my black iPhone 13 somewhere between the library entrance and the reading hall.',
            color: 'Black',
            brand: 'Apple',
            location: locationByName('Main Library')._id,
            locationName: 'Main Library',
            eventDate: daysAgo(3),
            reportedBy: studentOne._id,
            contactPreference: 'in_app' as const,
            privateDetails: 'Lock screen shows a golden retriever photo and the phone is in a dark blue silicone case.',
        },
        {
            itemType: 'LOST' as const,
            itemName: 'Grey North Face backpack',
            category: categoryBySlug('bags-luggage')._id,
            description: 'Grey backpack left in Science Block A lecture theatre after the morning class.',
            color: 'Grey',
            brand: 'North Face',
            location: locationByName('Science Block A')._id,
            locationName: 'Science Block A',
            eventDate: daysAgo(5),
            reportedBy: studentTwo._id,
            contactPreference: 'email' as const,
            privateDetails: 'Contains a lab notebook with my name on the inside cover and a silver keyring.',
        },
        {
            itemType: 'LOST' as const,
            itemName: 'Blue Hydro Flask water bottle',
            category: categoryBySlug('sports-equipment')._id,
            description: 'Blue insulated water bottle left on the basketball court bench.',
            color: 'Blue',
            brand: 'Hydro Flask',
            location: locationByName('Sports Complex')._id,
            locationName: 'Sports Complex',
            eventDate: daysAgo(2),
            reportedBy: studentTwo._id,
            contactPreference: 'in_app' as const,
            privateDetails: 'Has a faded sticker of a mountain on the side and a dent near the base.',
        },
        {
            itemType: 'LOST' as const,
            itemName: 'Student ID card',
            category: categoryBySlug('documents-ids')._id,
            description: 'White student ID card lost near the cafeteria counter.',
            color: 'White',
            location: locationByName('Cafeteria')._id,
            locationName: 'Cafeteria',
            eventDate: daysAgo(7),
            reportedBy: studentThree._id,
            contactPreference: 'in_app' as const,
            privateDetails: 'Card number ends with 0231 and the photo has a blue background.',
        },
        {
            itemType: 'LOST' as const,
            itemName: 'Silver Casio watch',
            category: categoryBySlug('jewellery-watches')._id,
            description: 'Silver digital watch lost in the Student Union common room.',
            color: 'Silver',
            brand: 'Casio',
            location: locationByName('Student Union')._id,
            locationName: 'Student Union',
            eventDate: daysAgo(10),
            reportedBy: studentOne._id,
            contactPreference: 'phone' as const,
            privateDetails: 'Engraved initials "A.B." on the back of the case.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'Black iPhone in blue case',
            category: categoryBySlug('electronics')._id,
            description: 'Black iPhone found on a reading table in the library, handed to the security office.',
            color: 'Black',
            brand: 'Apple',
            location: locationByName('Main Library')._id,
            locationName: 'Main Library',
            eventDate: daysAgo(2),
            reportedBy: officer._id,
            itemCondition: 'good' as const,
            handedToSecurity: true,
            custodyStatus: 'security_office' as const,
            custodyLocation: 'Security Office, Administration Block',
            assignedTo: officer._id,
            privateDetails: 'Lock screen wallpaper is a golden retriever; dark blue silicone case.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'Grey backpack',
            category: categoryBySlug('bags-luggage')._id,
            description: 'Grey backpack found under a seat in Science Block A.',
            color: 'Grey',
            brand: 'North Face',
            location: locationByName('Science Block A')._id,
            locationName: 'Science Block A',
            eventDate: daysAgo(4),
            reportedBy: studentThree._id,
            itemCondition: 'good' as const,
            handedToSecurity: false,
            custodyStatus: 'with_finder' as const,
            custodyLocation: 'With the finder',
            privateDetails: 'Contains a lab notebook and a silver keyring.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'Blue water bottle',
            category: categoryBySlug('sports-equipment')._id,
            description: 'Blue insulated bottle found on the basketball court bench, handed to security.',
            color: 'Blue',
            brand: 'Hydro Flask',
            location: locationByName('Sports Complex')._id,
            locationName: 'Sports Complex',
            eventDate: daysAgo(1),
            reportedBy: officer._id,
            itemCondition: 'fair' as const,
            handedToSecurity: true,
            custodyStatus: 'security_office' as const,
            custodyLocation: 'Security Office, Administration Block',
            assignedTo: officer._id,
            privateDetails: 'Mountain sticker on the side and a dent near the base.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'White ID card',
            category: categoryBySlug('documents-ids')._id,
            description: 'White student ID card found near the cafeteria counter.',
            color: 'White',
            location: locationByName('Cafeteria')._id,
            locationName: 'Cafeteria',
            eventDate: daysAgo(6),
            reportedBy: studentTwo._id,
            itemCondition: 'good' as const,
            handedToSecurity: true,
            custodyStatus: 'security_office' as const,
            custodyLocation: 'Security Office, Administration Block',
            privateDetails: 'Card number ends with 0231.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'Silver wrist watch',
            category: categoryBySlug('jewellery-watches')._id,
            description: 'Silver digital watch found in the Student Union common room.',
            color: 'Silver',
            brand: 'Casio',
            location: locationByName('Student Union')._id,
            locationName: 'Student Union',
            eventDate: daysAgo(9),
            reportedBy: studentThree._id,
            itemCondition: 'good' as const,
            handedToSecurity: false,
            custodyStatus: 'with_finder' as const,
            custodyLocation: 'With the finder',
            privateDetails: 'Initials engraved on the back of the case.',
        },
        {
            itemType: 'FOUND' as const,
            itemName: 'Black umbrella',
            category: categoryBySlug('other')._id,
            description: 'Black folding umbrella left at the library entrance.',
            color: 'Black',
            location: locationByName('Main Library')._id,
            locationName: 'Main Library',
            eventDate: daysAgo(1),
            reportedBy: studentOne._id,
            itemCondition: 'good' as const,
            handedToSecurity: false,
            custodyStatus: 'with_finder' as const,
            custodyLocation: 'With the finder',
            isSuspicious: true,
            flagReason: 'Report contains contact details that could not be verified.',
        },
    ];

    const createdItems = [];
    for (const sample of sampleItems) {
        createdItems.push(
            await Item.create({
                ...sample,
                reportRef: await generateRef('item'),
                images: [],
                itemStatus: 'open',
            })
        );
    }

    const foundPhone = createdItems.find((item) => item.itemName === 'Black iPhone in blue case')!;
    const foundBottle = createdItems.find((item) => item.itemName === 'Blue water bottle')!;
    const foundCard = createdItems.find((item) => item.itemName === 'White ID card')!;

    const pendingClaim = await Claim.create({
        claimRef: await generateRef('claim'),
        item: foundPhone._id,
        claimant: studentOne._id,
        explanation:
            'I lost my iPhone 13 in the library three days ago. I can describe the lock screen and the case, and I have the original purchase receipt.',
        purchaseDate: daysAgo(420),
        privateDetails: 'Lock screen shows a golden retriever photo and the phone is in a dark blue silicone case.',
        additionalInfo: 'I can bring the box and receipt to the security office.',
        status: 'pending',
        submittedAt: daysAgo(1),
    });
    foundPhone.itemStatus = 'claim_pending';
    await foundPhone.save();

    const approvedClaim = await Claim.create({
        claimRef: await generateRef('claim'),
        item: foundBottle._id,
        claimant: studentTwo._id,
        explanation:
            'The blue Hydro Flask is mine. I left it on the basketball court bench after training and the sticker matches my bottle.',
        purchaseDate: daysAgo(200),
        privateDetails: 'Mountain sticker on the side and a dent near the base.',
        status: 'approved',
        reviewedBy: officer._id,
        reviewReason: 'Description and private identifying details matched the item.',
        submittedAt: daysAgo(1),
        reviewedAt: new Date(),
    });
    foundBottle.itemStatus = 'approved';
    await foundBottle.save();

    await ItemReturn.create({
        returnRef: await generateRef('return'),
        item: foundBottle._id,
        claim: approvedClaim._id,
        returnedTo: studentTwo._id,
        handledBy: officer._id,
        collectionLocation: 'Security Office, Administration Block',
        scheduledDate: daysAgo(-2),
        status: 'scheduled',
        notes: 'Bring your student ID for verification.',
        history: [{ status: 'scheduled', at: new Date(), by: officer._id }],
    });

    await Claim.create({
        claimRef: await generateRef('claim'),
        item: foundCard._id,
        claimant: studentOne._id,
        explanation: 'I believe this ID card belongs to me because I lost mine last week near the cafeteria.',
        privateDetails: 'The card has a photo with a blue background.',
        status: 'rejected',
        reviewedBy: officer._id,
        reviewReason: 'The card number does not match the claimant.',
        submittedAt: daysAgo(5),
        reviewedAt: daysAgo(4),
    });

    await runMatchingForAllOpenLostItems();

    await Notification.insertMany([
        {
            user: studentOne._id,
            type: 'match_found',
            title: 'Possible match found',
            message: 'A found item looks like your lost Black iPhone 13. Review it and submit a claim if it is yours.',
            link: '/matches',
            item: createdItems[0]._id,
        },
        {
            user: studentOne._id,
            type: 'claim_submitted',
            title: 'Claim submitted',
            message: `Your claim ${pendingClaim.claimRef} has been sent for review.`,
            link: '/my-claims',
            item: foundPhone._id,
            claim: pendingClaim._id,
        },
        {
            user: studentTwo._id,
            type: 'claim_approved',
            title: 'Claim approved',
            message: 'Your claim for the blue water bottle was approved. Collection is scheduled.',
            link: '/my-claims',
            item: foundBottle._id,
            claim: approvedClaim._id,
        },
        {
            user: officer._id,
            type: 'claim_submitted',
            title: 'New ownership claim',
            message: 'Ama Boateng submitted a claim for "Black iPhone in blue case".',
            link: '/security/claims',
            item: foundPhone._id,
            claim: pendingClaim._id,
        },
        {
            user: admin._id,
            type: 'system',
            title: 'Suspicious report flagged',
            message: 'Black umbrella was flagged for review.',
            link: '/admin/items?suspicious=true',
        },
    ]);

    await AuditLog.insertMany([
        {
            actor: admin._id,
            actorName: admin.fullName,
            actorRole: admin.role,
            action: 'seed.completed',
            targetType: 'System',
            metadata: { items: createdItems.length },
        },
        {
            actor: officer._id,
            actorName: officer.fullName,
            actorRole: officer.role,
            action: 'claim.approved',
            targetType: 'Claim',
            targetId: approvedClaim.id,
            metadata: { claimRef: approvedClaim.claimRef },
        },
    ]);

    // eslint-disable-next-line no-console
    console.log(
        `[seed] created ${createdItems.length} items, 3 claims, matches and notifications`
    );
    // eslint-disable-next-line no-console
    console.log('[seed] demo accounts:');
    // eslint-disable-next-line no-console
    console.log(`  admin     ${CREDENTIALS.admin.email} / ${CREDENTIALS.admin.password}`);
    // eslint-disable-next-line no-console
    console.log(`  security  ${CREDENTIALS.security.email} / ${CREDENTIALS.security.password}`);
    // eslint-disable-next-line no-console
    console.log(`  student   ${CREDENTIALS.student.email} / ${CREDENTIALS.student.password}`);

    await disconnectDatabase();
}

main()
    .then(() => process.exit(0))
    .catch(async (error) => {
        // eslint-disable-next-line no-console
        console.error('[seed] failed:', error);
        await disconnectDatabase();
        process.exit(1);
    });
