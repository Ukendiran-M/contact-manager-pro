import { PrismaClient } from '@prisma/client'; 

const prisma = new PrismaClient(); 

async function main() { 
    await prisma.company.deleteMany({}); 
    console.log('Companies deleted'); 
    await prisma.portfolio.deleteMany({}); 
    console.log('Portfolios deleted'); 
} 

main().catch(console.error).finally(() => prisma.$disconnect());
