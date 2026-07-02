import { MongoClient } from "mongodb";
import { config } from "dotenv";
config();
async function main() {
  const client = new MongoClient(process.env.MONGODB_URI || "mongodb://localhost:27017/ute_shop");
  await client.connect();
  const db = client.db();
  const msg = await db.collection("messages").find().sort({ createdAt: -1 }).limit(1).toArray();
  console.log("Latest message:", JSON.stringify(msg, null, 2));
  await client.close();
}
main();
