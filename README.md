

# TapTileImageResizer Lambda Function

This AWS Lambda function is designed to handle on-demand image resizing and format conversion for HEIC and other image types. It integrates with Amazon S3 for storage and uses CloudFront for CDN delivery.

## 🧰 Tech Stack

- Node.js 22
- AWS Lambda (container image)
- AWS S3 (private bucket)
- AWS API Gateway
- AWS CloudFront (signed URLs + caching)
- Sharp v0.33 (image processing)
- aws-sdk v3

## 📁 S3 Folder Structure

```
uploads/
  └── {tileHashId}/
      ├── {fileHashId}.heic         # Original
      ├── {fileHashId}_w640_fitcover.webp
      ├── {fileHashId}_h480_fitcontain.heic
      └── ...
```

- Files are stored per tile under `uploads/{tileHashId}/`
- Resized/converted variants include width, height, fit, and format in the filename

## 🧾 API Gateway Endpoint

Example:

```
GET /convert?tileId=abc123&fileId=xyz456&width=640&format=webp&fit=cover
```

### Query Params

- `tileId` (required): Tile folder (hash)
- `fileId` (required): File hash without extension
- `width` (optional): Target width
- `height` (optional): Target height
- `fit` (optional): cover, contain, fill, inside, outside (default: cover)
- `format` (required): webp, heic, jpeg, etc.

## ⚙️ Behavior

- Looks for existing resized version in S3
- If not found, downloads original and creates resized version
- Uploads optimized result back to S3 for caching
- Streams result to client
- Returns `404` if original is missing

## 🌍 CloudFront

- Use signed URLs for secured delivery
- CloudFront caches resized results for faster access

## ✅ Example

```
https://secure-cdn.usetaptile.com/optimize?tileId=abc123&fileId=xyz456&width=720&format=heic
```

## 📝 Notes

- Avoid storing unnecessary formats; only generate on request
- Original HEIC should be retained for maximum flexibility
- Consider browser detection in frontend to request optimal format

---


## 🚀 Deployment Steps

### 1. Build the Docker Image
```bash
docker buildx build --platform linux/amd64 --provenance=false -t taptile-image-resizer .
```

### 2.a Create a repository if one doesn't already exist 
```bash
aws ecr get-login-password --region us-east-2 | docker login --username AWS --password-stdin 976283917913.dkr.ecr.us-east-2.amazonaws.com

aws ecr create-repository --repository-name taptile-image-resizer --region us-east-2 --image-scanning-configuration scanOnPush=true --image-tag-mutability MUTABLE
```

### 2. Tag and Push to Amazon ECR
```bash
docker tag taptile-image-resizer:latest 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
docker push 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
```



### 3. Create/Update Lambda Function
```bash
aws lambda create-function \
  --function-name taptile-image-resizer \
  --package-type Image \
  --code ImageUri=976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest \
  --role arn:aws:iam::976283917913:role/TapTileLambdaExecutionRole

# Or to update
aws lambda update-function-code \
  --function-name taptile-image-resizer \
  --image-uri 976283917913.dkr.ecr.us-east-2.amazonaws.com/taptile-image-resizer:latest
```

### 4. Connect to API Gateway
- Use AWS Console or `aws apigateway` CLI to create a new HTTP API Gateway
- Set up a route for `/optimize`
- Integrate with Lambda using Lambda proxy integration
- Deploy the API

### 5. Secure with CloudFront
- Set up CloudFront with origin pointing to the API Gateway endpoint
- Enable caching, signed URL support, and adjust TTLs as needed

Replace `[ACCOUNT_ID]` and `[LambdaExecutionRole]` with your actual values.


---

© 2025 TapTile, Inc.