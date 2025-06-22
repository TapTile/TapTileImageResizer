FROM public.ecr.aws/lambda/nodejs:22

# Copy function code
COPY index.js package*.json ./

# Install node_modules with precompiled sharp
RUN npm install --omit=dev

# Set Lambda handler
CMD [ "index.handler" ]