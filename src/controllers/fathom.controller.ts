import type { Request, Response } from 'express';
import { HttpError } from '../utils/http-error';
import { fathomService } from '../services/fathom.service';

const getAuthContext = (req: Request) => {
  if (!req.authContext) {
    throw new HttpError(401, 'Authentication context missing');
  }
  return req.authContext;
};

export const listMeetings = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { cursor, limit } = req.query;
  const response = await fathomService.listMeetings(context, {
    cursor: cursor?.toString(),
    limit: limit ? Number(limit) : undefined
  });
  res.json(response);
};

export const getMeetingSummary = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { id } = req.params;
  const response = await fathomService.getMeetingSummary(context, id);
  res.json(response);
};

export const getMeetingTranscript = async (req: Request, res: Response) => {
  const context = getAuthContext(req);
  const { id } = req.params;
  const { cursor, limit } = req.query;
  const response = await fathomService.getMeetingTranscript(context, id, {
    cursor: cursor?.toString(),
    limit: limit ? Number(limit) : undefined
  });
  res.json(response);
};
