import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { Readable } from "stream";

// Configure S3
const s3 = new S3Client({ region: "us-east-2" });

export const handler = async (event) => {
  const bucket = "taptiles-media";
  const key = decodeURIComponent(event.queryStringParameters.key);
  const format = event.queryStringParameters.format;
  if (!format) {
    return {
      statusCode: 400,
      body: "Missing required parameter: format"
    };
  }

  if (!["jpeg", "png", "webp"].includes(format)) {
    return {
      statusCode: 400,
      body: "Unsupported format. Supported formats are: jpeg, png, webp."
    };
  }

  if (!key) {
    return {
      statusCode: 400,
      body: "Missing required parameter: key"
    };
  }


  console.log(`Processing image: ${key} with format: ${format}`);
  const width = parseInt(event.queryStringParameters.width || "800", 10);
  const height = event.queryStringParameters.height
    ? parseInt(event.queryStringParameters.height, 10)
    : undefined;
  const fit = event.queryStringParameters.fit;

  const inputCommand = new GetObjectCommand({ Bucket: bucket, Key: key });

  const s3Response = await s3.send(inputCommand);
  if (!s3Response || !s3Response.Body) {
    return {
      statusCode: 404,
      body: "File not found in S3 (no body)"
    };
  }

  const streamToBuffer = async (stream) => {
    return new Promise((resolve, reject) => {
      const chunks = [];
      stream.on("data", (chunk) => chunks.push(chunk));
      stream.on("end", () => resolve(Buffer.concat(chunks)));
      stream.on("error", reject);
    });
  };

  const imageBuffer = await streamToBuffer(s3Response.Body);

  const transformedBuffer = await sharp(imageBuffer)
    .resize({ width, ...(height ? { height } : {}), ...(fit ? { fit } : {}) })
    .toFormat(format)
    .toBuffer();

  const sizeSuffix = height ? `${width}x${height}` : `${width}`;
  const fitSuffix = fit ? `_${fit}` : "";
  const outputKey = key.replace(/\.[^/.]+$/, "") + `_${sizeSuffix}${fitSuffix}.${format}`;
  await s3.send(new PutObjectCommand({
    Bucket: bucket,
    Key: outputKey,
    Body: transformedBuffer,
    ContentType: `image/${format}`
  }));

  const signedUrl = await getSignedUrl(s3, new GetObjectCommand({
    Bucket: bucket,
    Key: outputKey
  }), { expiresIn: 3600 });

  return {
    statusCode: 302,
    headers: {
      Location: signedUrl
    }
  };

};