import { config as loadEnv } from "dotenv";

loadEnv();

process.env.NODE_ENV = "test";
process.env.MONGO_URI =
  process.env.MONGO_URI_TEST ??
  "mongodb://127.0.0.1:27018/cabinet_dentaire_test?replicaSet=rs0";
