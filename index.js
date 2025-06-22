import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import { Readable } from "stream";

// Configure S3
const s3 = new S3Client({ region: "us-east-2" });

export const handler = async (event) => {
  const bucket = "taptiles-media";
  const tileId = event.queryStringParameters.tileId;
  const fileId = event.queryStringParameters.fileId;
  const format = event.queryStringParameters.format;

  if (!tileId || !fileId || !format) {
    return {
      statusCode: 400,
      body: "Missing required parameters: tileId, fileId, or format"
    };
  }

  const key = `uploads/${tileId}/${fileId}`;

  if (!["jpeg", "png", "webp"].includes(format)) {
    return {
      statusCode: 400,
      body: "Unsupported format. Supported formats are: jpeg, png, webp."
    };
  }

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

  const widthSuffix = width ? `w${width}` : "";
  const heightSuffix = height ? `h${height}` : "";
  const sizeSuffix = `${widthSuffix}${heightSuffix}`;
  const fitSuffix = fit ? `_${fit}` : "";
  const outputKey = key.replace(/\.[^/.]+$/, "") + `_${sizeSuffix}${fitSuffix}.${format}`;

  console.log(`Transformed image will be saved as: ${outputKey}`);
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