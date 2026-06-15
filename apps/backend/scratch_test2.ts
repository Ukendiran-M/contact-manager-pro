import fetch from 'node-fetch';

async function run() {
    try {
        // Register a test user
        const email = `test_${Date.now()}@test.com`;
        const resReg = await fetch('http://localhost:3000/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'password', name: 'Tester' })
        });
        const regData = await resReg.json();
        const token = regData.token || (regData.data && regData.data.token);
        
        console.log("Got token:", !!token);

        // Upload CSV payload
        const payload = {
            portfolioId: "123e4567-e89b-12d3-a456-426614174000",
            companies: [
                {
                    name: "Test Co",
                    industry: "Tech",
                    primaryPhone: ""
                }
            ]
        };

        const resImp = await fetch('http://localhost:3000/api/import/bulk-import', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(payload)
        });

        console.log("STATUS:", resImp.status);
        console.log("RESPONSE:", await resImp.text());

    } catch (e) {
        console.error(e);
    }
}
run();
