import fetch from 'node-fetch';

async function test() {
    try {
        const res = await fetch('http://localhost:3000/api/import/bulk-import', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                portfolioId: "1",
                companies: [
                    {
                        name: "Test",
                        industry: "Test",
                        primaryPhone: ""
                    }
                ]
            })
        });
        const text = await res.text();
        console.log("STATUS:", res.status);
        console.log("RESPONSE:", text);
    } catch(e) {
        console.error(e);
    }
}
test();
