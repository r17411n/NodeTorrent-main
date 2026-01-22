import * as readline from 'node:readline/promises';

let rl = readline.createInterface({ input: process.stdin, output: process.stdout });

async function main() {
	try {
		const answer = await rl.question('What is your favorite food? ');
		console.log(`Oh, so your favorite food is ${answer}`);
	} finally {
		rl.close();
	}
}

main();